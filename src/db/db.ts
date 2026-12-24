import Dexie, { type EntityTable } from 'dexie';
import type { BodyWeight, CustomExercise, Gym, Note, Profile, RunPreset, RunSession, Session, Workout } from './types';

/**
 * Database locale (IndexedDB tramite Dexie). Nessun backend: i dati restano sul dispositivo.
 * Per cambiare lo schema aggiungere una nuova db.version(n) – mai modificare quelle esistenti.
 */
export class GymDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  gyms!: EntityTable<Gym, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  runPresets!: EntityTable<RunPreset, 'id'>;
  runs!: EntityTable<RunSession, 'id'>;
  weights!: EntityTable<BodyWeight, 'id'>;
  notes!: EntityTable<Note, 'id'>;
  customExercises!: EntityTable<CustomExercise, 'id'>;

  constructor() {
    super('gymlog');
    this.version(1).stores({
      profile: 'id',
      gyms: 'id, name',
      workouts: 'id, name, updatedAt',
      sessions: 'id, startedAt, workoutId, gymId',
      runPresets: 'id, name',
      runs: 'id, startedAt, presetId',
      weights: 'id, date',
      notes: 'id, date',
      customExercises: 'id, name',
    });
  }
}

export const db = new GymDB();

export const TABLES = ['profile', 'gyms', 'workouts', 'sessions', 'runPresets', 'runs', 'weights', 'notes', 'customExercises'] as const;
export type TableName = (typeof TABLES)[number];

/** UUID v4. crypto.randomUUID esiste solo in contesti sicuri (HTTPS/localhost): da http://192.168… serve il fallback. */
export const uid = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
export const now = () => Date.now();

/** Chiede al browser di non cancellare i dati in caso di poco spazio (importante su iOS). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
