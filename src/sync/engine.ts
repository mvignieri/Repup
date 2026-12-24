import { db, TABLES, type TableName } from '../db/db';
import { clearDirty, getDirty, keyOf, KEYS, kv, markAllDirty, markRemote, resetDirty, splitKey } from './tracker';

/**
 * Motore di sincronizzazione "local-first".
 *
 * - IndexedDB resta la fonte di verità per l'interfaccia: l'app funziona identica anche offline.
 * - Sul server ogni record è una riga (tabella, id, data jsonb, updated_at, deleted) protetta da RLS.
 * - Conflitti: vince la modifica più recente (last-write-wins su updatedAt), sia in invio
 *   (la funzione SQL push_records ignora le righe più vecchie) sia in ricezione.
 * - Le eliminazioni viaggiano come "tombstone" (deleted = true) così arrivano anche agli altri dispositivi.
 */

export interface RemoteRow {
  tbl: string;
  id: string;
  data: Record<string, unknown> | null;
  deleted: boolean;
  updated_at: number;
  server_ts?: string;
}

/** Il server visto dal motore: astratto così i test possono usare un finto server in memoria. */
export interface Remote {
  push(rows: RemoteRow[]): Promise<void>;
  /** Tutte le righe dell'utente con server_ts > since (tutte se since è null). */
  pull(since: string | null): Promise<RemoteRow[]>;
}

const PUSH_BATCH = 200;
/** Margine sul cursore: una riga scritta in una transazione lenta può comparire "nel passato". */
const PULL_OVERLAP_MS = 60_000;

export async function pushDirty(remote: Remote): Promise<number> {
  const snapshot = getDirty();
  const keys = Object.keys(snapshot);
  if (!keys.length) return 0;
  const rows: RemoteRow[] = [];
  for (const k of keys) {
    const [tbl, id] = splitKey(k);
    if (!(TABLES as readonly string[]).includes(tbl)) continue;
    const rec = (await db.table(tbl).get(id)) as ({ updatedAt?: number } & Record<string, unknown>) | undefined;
    rows.push(rec
      ? { tbl, id, data: rec, deleted: false, updated_at: rec.updatedAt ?? snapshot[k] }
      : { tbl, id, data: null, deleted: true, updated_at: snapshot[k] });
  }
  for (let i = 0; i < rows.length; i += PUSH_BATCH) await remote.push(rows.slice(i, i + PUSH_BATCH));
  clearDirty(snapshot);
  return rows.length;
}

export async function pullRemote(remote: Remote): Promise<number> {
  const cursor = kv.get(KEYS.cursor);
  const since = cursor ? new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString() : null;
  const rows = await remote.pull(since);
  if (!rows.length) return 0;
  const pending = getDirty();
  let applied = 0;
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async (tx) => {
    markRemote(tx);
    for (const r of rows) {
      if (!(TABLES as readonly string[]).includes(r.tbl)) continue;
      const table = db.table(r.tbl as TableName);
      const local = (await table.get(r.id)) as { updatedAt?: number } | undefined;
      if (local && (local.updatedAt ?? 0) >= r.updated_at) continue; // la copia locale è più recente o uguale
      if (!local && (pending[keyOf(r.tbl, r.id)] ?? 0) >= r.updated_at) continue; // eliminato qui dopo
      if (r.deleted) {
        if (local) { await table.delete(r.id); applied++; }
      } else if (r.data) {
        await table.put({ ...r.data, id: r.id });
        applied++;
      }
    }
  });
  const maxTs = rows.reduce((m, r) => (r.server_ts && r.server_ts > m ? r.server_ts : m), cursor ?? '');
  if (maxTs) kv.set(KEYS.cursor, maxTs);
  return applied;
}

/** Un giro completo: prima invia le modifiche locali, poi scarica quelle degli altri dispositivi. */
export async function syncOnce(remote: Remote): Promise<{ pushed: number; pulled: number }> {
  const pushed = await pushDirty(remote);
  const pulled = await pullRemote(remote);
  kv.set(KEYS.last, String(Date.now()));
  return { pushed, pulled };
}

/** Svuota il database locale senza generare eliminazioni da inviare al cloud. */
export async function wipeLocal() {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async (tx) => {
    markRemote(tx);
    for (const t of TABLES) await db.table(t).clear();
  });
  resetDirty();
  kv.del(KEYS.cursor);
  kv.del(KEYS.last);
  kv.del('currentGym');
}

/**
 * Da chiamare quando un utente accede. Tre casi:
 * - stesso utente dell'ultima volta: niente da fare;
 * - dispositivo mai sincronizzato: i dati locali vengono "adottati" dall'account (inviati tutti);
 * - dispositivo usato da un altro account: i dati locali (che sono già nel cloud dell'altro) vengono rimossi.
 */
export async function prepareForUser(userId: string): Promise<'same' | 'adopted' | 'switched'> {
  const prev = kv.get(KEYS.user);
  if (prev === userId) return 'same';
  let result: 'adopted' | 'switched';
  if (prev) {
    await wipeLocal();
    result = 'switched';
  } else {
    await markAllDirty();
    kv.del(KEYS.cursor);
    result = 'adopted';
  }
  kv.set(KEYS.user, userId);
  return result;
}

/** Uscita dall'account: i dati restano nel cloud e vengono tolti dal dispositivo. */
export async function forgetUser() {
  await wipeLocal();
  kv.del(KEYS.user);
}
