import type { Transaction } from 'dexie';
import { db, TABLES, type TableName } from '../db/db';

/**
 * Tiene traccia delle modifiche locali da inviare al cloud.
 *
 * Gli hook di Dexie intercettano ogni creazione, modifica ed eliminazione su tutte le tabelle e
 * registrano la chiave "tabella/id" in una lista di modifiche pendenti (salvata in localStorage,
 * così sopravvive alla chiusura dell'app). L'invio rilegge sempre lo stato attuale del record:
 * se il record non esiste più, viene inviata un'eliminazione.
 *
 * Le scritture che arrivano dal cloud girano in transazioni marcate con markRemote(): gli hook le
 * ignorano, così non vengono rimandate indietro e non cambiano updatedAt.
 */

// --- piccolo key/value: localStorage nel browser, memoria nei test (Node) -------------------------
const mem = new Map<string, string>();
function storage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch { /* Node senza localStorage */ }
  return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
}
export const kv = {
  get: (k: string) => storage().getItem(k),
  set: (k: string, v: string) => storage().setItem(k, v),
  del: (k: string) => storage().removeItem(k),
};

export const KEYS = { dirty: 'sync:dirty', cursor: 'sync:cursor', user: 'sync:user', last: 'sync:last' } as const;

// --- modifiche pendenti -------------------------------------------------------------------------
export type Dirty = Record<string, number>; // "tabella/id" -> istante della modifica (ms)

let dirty: Dirty = loadDirty();
const listeners = new Set<() => void>();

function loadDirty(): Dirty {
  try { return JSON.parse(kv.get(KEYS.dirty) ?? '{}') as Dirty; } catch { return {}; }
}
function saveDirty() {
  kv.set(KEYS.dirty, JSON.stringify(dirty));
  for (const l of listeners) l();
}

export const keyOf = (table: string, id: string) => `${table}/${id}`;
export function splitKey(k: string): [TableName, string] {
  const i = k.indexOf('/');
  return [k.slice(0, i) as TableName, k.slice(i + 1)];
}

export function markDirty(table: string, id: string, ts = Date.now()) {
  const k = keyOf(table, id);
  dirty[k] = Math.max(dirty[k] ?? 0, ts);
  saveDirty();
}
export const getDirty = (): Dirty => ({ ...dirty });
export const pendingCount = () => Object.keys(dirty).length;

/** Toglie dalla lista le chiavi inviate, ma solo se nel frattempo non sono state modificate di nuovo. */
export function clearDirty(sent: Dirty) {
  for (const [k, ts] of Object.entries(sent)) if (dirty[k] === ts) delete dirty[k];
  saveDirty();
}
export function resetDirty() {
  dirty = {};
  saveDirty();
}
/** Segna come da inviare tutto il contenuto locale (primo accesso con dati già presenti). */
export async function markAllDirty() {
  for (const t of TABLES) {
    const rows = (await db.table(t).toArray()) as { id: string; updatedAt?: number }[];
    for (const r of rows) dirty[keyOf(t, r.id)] = Math.max(dirty[keyOf(t, r.id)] ?? 0, r.updatedAt ?? Date.now());
  }
  saveDirty();
}

export function onDirtyChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// --- transazioni provenienti dal cloud ----------------------------------------------------------
const remoteTx = new WeakSet<object>();
export const markRemote = (tx: Transaction) => remoteTx.add(tx);
const isRemote = (tx: Transaction | undefined) => !!tx && remoteTx.has(tx);

// --- hook ---------------------------------------------------------------------------------------
let installed = false;
export function installTracker() {
  if (installed) return;
  installed = true;
  for (const t of TABLES) {
    const table = db.table(t);
    table.hook('creating', function (key, obj: { id?: string; updatedAt?: number }, tx) {
      if (isRemote(tx)) return;
      // Ogni scrittura locale è la più recente (anche il ripristino di un backup vecchio).
      obj.updatedAt = Date.now();
      const id = String(key ?? obj.id);
      this.onsuccess = () => markDirty(t, id, obj.updatedAt);
    });
    table.hook('updating', function (_mods, key, _obj, tx) {
      if (isRemote(tx)) return;
      const ts = Date.now();
      this.onsuccess = () => markDirty(t, String(key), ts);
      return { updatedAt: ts };
    });
    table.hook('deleting', function (key, obj: { updatedAt?: number } | undefined, tx) {
      if (isRemote(tx)) return;
      // L'eliminazione deve risultare più recente dell'ultima modifica del record.
      const ts = Math.max(Date.now(), (obj?.updatedAt ?? 0) + 1);
      this.onsuccess = () => markDirty(t, String(key), ts);
    });
  }
}
