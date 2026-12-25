import { db, now, uid } from '../db/db';
import type { Profile, RunPreset, RunSession, Session, SessionExercise, SportId, Workout } from '../db/types';
import { unlockAudio } from './audio';
import { generateFartlek } from './fartlek';
import { buildSessionExercises } from './progression';

export async function activeSession(): Promise<Session | undefined> {
  return (await db.sessions.orderBy('startedAt').reverse().limit(5).toArray()).find((s) => !s.endedAt);
}

export async function activeRun(): Promise<RunSession | undefined> {
  return (await db.runs.orderBy('startedAt').reverse().limit(5).toArray()).find((s) => !s.endedAt);
}

/** Avvia una sessione di pesi (da scheda o libera). Restituisce l'id oppure null se l'utente annulla. */
/**
 * Crea un allenamento in preparazione (la durata parte con «Inizia»).
 * - da una scheda: blocchi copiati con i carichi suggeriti
 * - libero: vuoto, si scelgono gli esercizi
 * - `opts.items`: blocchi già pronti (es. una sessione di calcio dal programma, un intervallo singolo)
 */
export async function startSession(workout: Workout | undefined, gymId: string | undefined, profile?: Profile, opts?: { items?: SessionExercise[]; name?: string; sport?: SportId }): Promise<string | null> {
  unlockAudio();
  const cur = await activeSession();
  if (cur) {
    if (!window.confirm(`C'è già un allenamento in corso ("${cur.name}"). Vuoi chiuderlo e iniziarne uno nuovo?`)) return null;
    await db.sessions.update(cur.id, { endedAt: now(), rest: undefined, updatedAt: now() });
  }
  const t = now();
  const s: Session = {
    id: uid(),
    name: opts?.name ?? workout?.name ?? 'Allenamento libero',
    sport: opts?.sport,
    workoutId: workout?.id,
    gymId,
    startedAt: t,
    // si parte sempre dalla preparazione (scelta o ritocco degli esercizi): la durata inizia solo con «Inizia allenamento»
    pending: true,
    exercises: opts?.items ?? (workout ? await buildSessionExercises(workout, profile?.weightStep ?? 2.5) : []),
    createdAt: t,
    updatedAt: t,
  };
  await db.sessions.add(s);
  return s.id;
}

export async function startRun(preset: RunPreset, gymId?: string, seed?: number, phases = generateFartlek(preset, seed), link?: { sessionId: string; blockUid: string }): Promise<string | null> {
  unlockAudio();
  const cur = await activeRun();
  if (cur) {
    if (!window.confirm('C\'è già una corsa in corso. Vuoi chiuderla e iniziarne una nuova?')) return null;
    await finishRun(cur, false);
  }
  const t = now();
  const r: RunSession = {
    id: uid(), name: preset.name, mode: preset.mode, presetId: preset.id, gymId, phases, sessionId: link?.sessionId, blockUid: link?.blockUid,
    plannedSec: phases.reduce((s, p) => s + p.durationSec, 0), startedAt: t, pausedMs: 0, completed: false, createdAt: t, updatedAt: t,
  };
  await db.runs.add(r);
  return r.id;
}

export function runElapsedSec(r: RunSession, at = Date.now()): number {
  const end = r.endedAt ?? r.pausedAt ?? at;
  return Math.max(0, (end - r.startedAt - r.pausedMs) / 1000);
}

export async function finishRun(r: RunSession, completed: boolean) {
  const t = now();
  const elapsed = Math.min(r.plannedSec, runElapsedSec(r, t));
  await db.runs.update(r.id, { endedAt: t, pausedAt: undefined, completed, elapsedSec: Math.round(elapsed), updatedAt: t });
}

/** Stima della durata di una scheda (lavoro ~40 s a serie + recuperi; corse: durata del preset). */
export function estimateWorkoutSec(w: Pick<Workout, 'exercises'>): number {
  return w.exercises.reduce((sum, e) => {
    if (e.run) return sum + e.run.preset.totalMin * 60 + 60;
    if (e.activity) return sum + (e.activity.plannedMin ?? 60) * 60;
    if (e.wod) return sum + ((e.wod.minutes ?? 15) * 60) + 120;
    const work = e.sets.reduce((a, s) => a + (s.durationSec ?? 40), 0);
    return sum + work + Math.max(0, e.sets.length - 1) * e.restSec + 60;
  }, 0);
}
