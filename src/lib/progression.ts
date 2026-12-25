import { db, uid as newId } from '../db/db';
import type { PlannedSet, Session, SessionExercise, SetLog, Tracking, Workout } from '../db/types';

/** Massimale stimato (formula di Epley). */
export const e1rm = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));

export function setVolume(s: SetLog): number {
  return s.done && !s.warmup && s.weight && s.reps ? s.weight * s.reps : 0;
}

export function sessionVolume(session: Session): number {
  return session.exercises.reduce((v, ex) => v + ex.sets.reduce((a, s) => a + setVolume(s), 0), 0);
}

export const doneSets = (session: Session) => session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

export interface ExerciseHistoryPoint {
  sessionId: string;
  date: number;
  bestE1rm?: number;
  maxWeight?: number;
  maxReps?: number;
  maxDuration?: number;
  volume: number;
  sets: SetLog[];
}

/** Storico di un esercizio, dal più vecchio al più recente (solo sessioni concluse). */
export async function exerciseHistory(exerciseId: string): Promise<ExerciseHistoryPoint[]> {
  const sessions = await db.sessions.orderBy('startedAt').toArray();
  const out: ExerciseHistoryPoint[] = [];
  for (const s of sessions) {
    if (!s.endedAt) continue;
    const sets = s.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((x) => x.done && !x.warmup));
    if (!sets.length) continue;
    const p: ExerciseHistoryPoint = { sessionId: s.id, date: s.startedAt, volume: 0, sets };
    for (const x of sets) {
      if (x.weight && x.reps) {
        p.bestE1rm = Math.max(p.bestE1rm ?? 0, e1rm(x.weight, x.reps));
        p.volume += x.weight * x.reps;
      }
      if (x.weight != null) p.maxWeight = Math.max(p.maxWeight ?? 0, x.weight);
      if (x.reps != null) p.maxReps = Math.max(p.maxReps ?? 0, x.reps);
      if (x.durationSec != null) p.maxDuration = Math.max(p.maxDuration ?? 0, x.durationSec);
    }
    out.push(p);
  }
  return out;
}

export interface Records {
  maxWeight?: number;
  bestE1rm?: number;
  maxReps?: number;
  maxDuration?: number;
  maxVolume?: number;
}

export function recordsOf(history: ExerciseHistoryPoint[]): Records {
  const r: Records = {};
  for (const p of history) {
    if (p.maxWeight != null) r.maxWeight = Math.max(r.maxWeight ?? 0, p.maxWeight);
    if (p.bestE1rm != null) r.bestE1rm = Math.max(r.bestE1rm ?? 0, p.bestE1rm);
    if (p.maxReps != null) r.maxReps = Math.max(r.maxReps ?? 0, p.maxReps);
    if (p.maxDuration != null) r.maxDuration = Math.max(r.maxDuration ?? 0, p.maxDuration);
    if (p.volume) r.maxVolume = Math.max(r.maxVolume ?? 0, p.volume);
  }
  return r;
}

/**
 * Doppia progressione (semplice e collaudata):
 * se nell'ultima sessione tutte le serie allenanti sono state completate raggiungendo le ripetizioni
 * obiettivo, si propone +step kg; altrimenti si ripete lo stesso carico.
 * Per gli esercizi a ripetizioni si propone +1 ripetizione, per quelli a tempo +5″.
 */
export function suggestSets(planned: PlannedSet[], tracking: Tracking, last: SessionExercise | undefined, step: number): PlannedSet[] {
  if (!last) return planned.map((p) => ({ ...p }));
  const working = last.sets.filter((s) => !s.warmup);
  const allHit = working.length > 0 && working.every((s) => s.done && (s.target?.reps == null || (s.reps ?? 0) >= s.target.reps) && (s.target?.durationSec == null || (s.durationSec ?? 0) >= s.target.durationSec));
  let wi = 0;
  return planned.map((p) => {
    if (p.warmup) return { ...p };
    const prev = working[wi++] ?? working[working.length - 1];
    if (!prev) return { ...p };
    switch (tracking) {
      case 'weight_reps': {
        const base = prev.weight ?? p.weight;
        return { ...p, weight: base != null ? round2(allHit ? base + step : base) : undefined };
      }
      case 'reps':
        return { ...p, reps: allHit && p.reps != null ? Math.max(p.reps, (prev.reps ?? 0) + 1) : p.reps };
      case 'duration':
        return { ...p, durationSec: allHit && p.durationSec != null ? Math.max(p.durationSec, (prev.durationSec ?? 0) + 5) : p.durationSec };
    }
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Ultima esecuzione conclusa di un esercizio. */
export async function lastPerformance(exerciseId: string, excludeSessionId?: string): Promise<SessionExercise | undefined> {
  const sessions = await db.sessions.orderBy('startedAt').reverse().toArray();
  for (const s of sessions) {
    if (!s.endedAt || s.id === excludeSessionId) continue;
    const ex = s.exercises.find((e) => e.exerciseId === exerciseId);
    if (ex && ex.sets.some((x) => x.done)) return ex;
  }
  return undefined;
}

/** Crea una sessione a partire da una scheda, precompilando i carichi con la progressione. */
export async function buildSessionExercises(workout: Workout, step: number): Promise<SessionExercise[]> {
  const out: SessionExercise[] = [];
  for (const we of workout.exercises) {
    if (we.run) {
      // blocco di corsa: copia del preset aggiornato, nessuna serie
      const preset = (await db.runPresets.get(we.run.presetId)) ?? we.run.preset;
      out.push({ uid: newId(), exerciseId: we.exerciseId, tracking: 'duration', restSec: 0, note: we.note, sets: [], run: { presetId: we.run.presetId, preset } });
      continue;
    }
    if (we.activity) {
      out.push({ uid: newId(), exerciseId: we.exerciseId, tracking: 'duration', restSec: 0, note: we.note, sets: [], activity: { sport: we.activity.sport, plannedMin: we.activity.plannedMin } });
      continue;
    }
    if (we.wod) {
      const { format, minutes, rounds, name, items } = we.wod;
      out.push({ uid: newId(), exerciseId: we.exerciseId, tracking: 'reps', restSec: 0, note: we.note, sets: [], wod: { format, minutes, rounds, name, items: items.map((i) => ({ ...i })) } });
      continue;
    }
    const last = await lastPerformance(we.exerciseId);
    const suggested = suggestSets(we.sets, we.tracking, last, step);
    out.push({
      uid: newId(),
      exerciseId: we.exerciseId,
      tracking: we.tracking,
      restSec: we.restSec,
      note: we.note,
      sets: suggested.map((s, i) => ({ ...s, done: false, target: we.sets[i] })),
    });
  }
  return out;
}
