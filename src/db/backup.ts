import { db, TABLES } from './db';

export const BACKUP_VERSION = 1;

export interface Backup {
  app: 'gymlog';
  version: number;
  exportedAt: string;
  data: Record<string, unknown[]>;
}

export async function exportBackup(): Promise<Backup> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  return { app: 'gymlog', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

export function downloadJson(obj: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Ripristina un backup. mode 'replace' svuota prima il database, 'merge' sovrascrive solo gli id presenti. */
export async function importBackup(json: unknown, mode: 'replace' | 'merge'): Promise<number> {
  const b = json as Backup;
  if (!b || b.app !== 'gymlog' || typeof b.data !== 'object') throw new Error('File non valido: non è un backup RepUp.');
  if (b.version > BACKUP_VERSION) throw new Error('Backup creato con una versione più recente dell\'app.');
  let count = 0;
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = b.data[t];
      // bulkDelete (non clear) così le eliminazioni vengono sincronizzate anche nel cloud.
      if (mode === 'replace') await db.table(t).bulkDelete(await db.table(t).toCollection().primaryKeys());
      if (Array.isArray(rows) && rows.length) {
        await db.table(t).bulkPut(rows);
        count += rows.length;
      }
    }
  });
  return count;
}
