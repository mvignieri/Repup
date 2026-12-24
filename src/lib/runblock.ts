import { db, uid } from '../db/db';
import type { RunBlock, RunPreset, Session, SessionExercise, Workout, WorkoutExercise } from '../db/types';

/** Blocchi di corsa dentro schede e allenamenti. */

export const runItemId = (presetId: string) => `run:${presetId}`;
export const isRunItem = (e: { run?: RunBlock }): e is { run: RunBlock } & typeof e => !!e.run;

export function makeRunItem(preset: RunPreset): WorkoutExercise {
  return { uid: uid(), exerciseId: runItemId(preset.id), tracking: 'duration', restSec: 0, sets: [], run: { presetId: preset.id, preset: { ...preset } } };
}

export const runTypeLabel = (p: RunPreset) => (p.type === 'steady' ? 'Corsa continua' : 'Fartlek');
export const runModeLabel = (p: RunPreset) => (p.mode === 'treadmill' ? 'tapis roulant' : 'all\'aperto');

/** Preset aggiornato se esiste ancora, altrimenti la copia salvata nel blocco. */
export async function resolvePreset(block: RunBlock): Promise<RunPreset> {
  return (await db.runPresets.get(block.presetId)) ?? block.preset;
}

/** "4 esercizi · 1 corsa" */
export function itemsSummary(items: { run?: RunBlock }[]): string {
  const runs = items.filter((e) => e.run).length;
  const ex = items.length - runs;
  const parts = [];
  if (ex || !runs) parts.push(`${ex} ${ex === 1 ? 'esercizio' : 'esercizi'}`);
  if (runs) parts.push(`${runs} ${runs === 1 ? 'corsa' : 'corse'}`);
  return parts.join(' · ');
}

/** Blocchi di corsa di una sessione completati (corsa conclusa). */
export function runBlocksDone(s: Session, runsById: Map<string, { endedAt?: number }>): number {
  return s.exercises.filter((e) => e.run?.runId && runsById.get(e.run.runId)?.endedAt).length;
}

export function sessionRunItems(s: Session): SessionExercise[] {
  return s.exercises.filter((e) => e.run);
}

export function workoutHasContent(w: Workout): boolean {
  return w.exercises.length > 0;
}
