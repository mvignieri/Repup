import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/db';
import { forgetUser, prepareForUser, pullRemote, pushDirty, syncOnce, type Remote, type RemoteRow } from '../src/sync/engine';
import { getDirty, installTracker, KEYS, kv, pendingCount, resetDirty } from '../src/sync/tracker';

installTracker();

/** Finto server: stessa semantica di push_records (vince updated_at maggiore) e cursore su server_ts. */
function fakeRemote() {
  const rows = new Map<string, RemoteRow>();
  let clock = Date.parse('2026-01-01T00:00:00Z');
  const stamp = () => new Date((clock += 1000)).toISOString();
  const remote: Remote & { rows: typeof rows; external(r: Omit<RemoteRow, 'server_ts'>): void } = {
    rows,
    async push(batch) {
      for (const r of batch) {
        const k = `${r.tbl}/${r.id}`;
        const cur = rows.get(k);
        if (!cur || cur.updated_at < r.updated_at) rows.set(k, { ...r, data: r.data ? structuredClone(r.data) : null, server_ts: stamp() });
      }
    },
    async pull(since) {
      return [...rows.values()].filter((r) => !since || r.server_ts! > since).sort((a, b) => a.server_ts!.localeCompare(b.server_ts!));
    },
    /** Scrittura fatta da un altro dispositivo. */
    external(r) { void remote.push([r as RemoteRow]); },
  };
  return remote;
}

const gym = (id: string, name: string) => ({ id, name, equipment: [], schedule: [], createdAt: 1, updatedAt: 1 });

beforeEach(async () => {
  await forgetUser();
  resetDirty();
});

describe('tracker', () => {
  it('segna come pendenti creazioni, modifiche ed eliminazioni e aggiorna updatedAt', async () => {
    await db.gyms.add(gym('g1', 'A'));
    expect(Object.keys(getDirty())).toEqual(['gyms/g1']);
    await db.gyms.update('g1', { name: 'B' });
    expect((await db.gyms.get('g1'))!.updatedAt).toBeGreaterThan(1);
    await db.gyms.delete('g1');
    expect(pendingCount()).toBe(1);
  });
});

describe('sync engine', () => {
  it('invia record ed eliminazioni, poi svuota la coda', async () => {
    const r = fakeRemote();
    await db.gyms.add(gym('g1', 'Centro'));
    await db.gyms.add(gym('g2', 'Mare'));
    await db.gyms.delete('g2');
    await pushDirty(r);
    expect(pendingCount()).toBe(0);
    expect(r.rows.get('gyms/g1')!.data!.name).toBe('Centro');
    expect(r.rows.get('gyms/g2')!.deleted).toBe(true);
  });

  it('applica i dati remoti senza rimetterli in coda', async () => {
    const r = fakeRemote();
    r.external({ tbl: 'gyms', id: 'x', data: gym('x', 'Remota') as never, deleted: false, updated_at: 5 });
    r.external({ tbl: 'notes', id: 'n', data: { id: 'n', date: '2026-01-01', text: 'ciao', createdAt: 1, updatedAt: 5 }, deleted: false, updated_at: 5 });
    expect(await pullRemote(r)).toBe(2);
    expect((await db.gyms.get('x'))!.name).toBe('Remota');
    expect((await db.gyms.get('x'))!.updatedAt).toBe(1); // non toccato dall'hook
    expect(pendingCount()).toBe(0);
    expect(kv.get(KEYS.cursor)).toBeTruthy();
  });

  it('vince la modifica più recente in entrambe le direzioni', async () => {
    const r = fakeRemote();
    await db.gyms.add(gym('g', 'Locale'));
    await syncOnce(r);
    const localTs = (await db.gyms.get('g'))!.updatedAt;
    // un altro dispositivo modifica dopo → arriva qui
    r.external({ tbl: 'gyms', id: 'g', data: { ...gym('g', 'Dal telefono'), updatedAt: localTs + 10 }, deleted: false, updated_at: localTs + 10 });
    await syncOnce(r);
    expect((await db.gyms.get('g'))!.name).toBe('Dal telefono');
    // una modifica remota più vecchia viene ignorata
    r.rows.delete('gyms/g');
    r.external({ tbl: 'gyms', id: 'g', data: { ...gym('g', 'Vecchia'), updatedAt: 2 }, deleted: false, updated_at: 2 });
    kv.del(KEYS.cursor);
    await pullRemote(r);
    expect((await db.gyms.get('g'))!.name).toBe('Dal telefono');
  });

  it('propaga le eliminazioni fatte su un altro dispositivo', async () => {
    const r = fakeRemote();
    await db.notes.add({ id: 'n1', date: '2026-01-01', text: 'x', createdAt: 1, updatedAt: 1 });
    await syncOnce(r);
    const ts = r.rows.get('notes/n1')!.updated_at;
    r.external({ tbl: 'notes', id: 'n1', data: null, deleted: true, updated_at: ts + 1 });
    await syncOnce(r);
    expect(await db.notes.get('n1')).toBeUndefined();
    expect(pendingCount()).toBe(0);
  });

  it('primo accesso: adotta i dati locali; cambio account: li rimuove', async () => {
    const r = fakeRemote();
    await db.gyms.add(gym('g', 'Mia'));
    resetDirty(); // come se fossero dati creati prima del tracker
    expect(await prepareForUser('u1')).toBe('adopted');
    await syncOnce(r);
    expect(r.rows.has('gyms/g')).toBe(true);
    expect(await prepareForUser('u1')).toBe('same');
    expect(await prepareForUser('u2')).toBe('switched');
    expect(await db.gyms.count()).toBe(0);
    expect(pendingCount()).toBe(0);
  });
});
