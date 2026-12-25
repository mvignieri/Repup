import { db, uid } from '../db/db';
import type { ActivityBlock, RunBlock, RunPreset, Session, SessionExercise, SportId, WodBlock, WodFormat, Workout, WorkoutExercise } from '../db/types';
import { activityTitle } from './sports';

/**
 * Blocchi di schede e allenamenti. Un elemento di `exercises` può essere:
 * - un esercizio a serie (nessun campo speciale)
 * - un blocco di intervalli (`run`: fartlek o continuo, corsa / bici / vogatore)
 * - un blocco attività (`activity`: calcio, nuoto, bici, yoga…)
 * - un WOD / circuito (`wod`)
 */
export type BlockKind = 'strength' | 'run' | 'activity' | 'wod';

type AnyItem = Pick<WorkoutExercise, 'run' | 'activity' | 'wod'>;

export const blockKind = (e: AnyItem): BlockKind => (e.run ? 'run' : e.activity ? 'activity' : e.wod ? 'wod' : 'strength');

export const runItemId = (presetId: string) => `run:${presetId}`;
export const isRunItem = (e: { run?: RunBlock }): e is { run: RunBlock } & typeof e => !!e.run;

export function makeRunItem(preset: RunPreset): WorkoutExercise {
  return { uid: uid(), exerciseId: runItemId(preset.id), tracking: 'duration', restSec: 0, sets: [], run: { presetId: preset.id, preset: { ...preset } } };
}

export function makeActivityItem(sport: SportId, plannedMin?: number): WorkoutExercise {
  const activity: ActivityBlock = { sport, plannedMin };
  return { uid: uid(), exerciseId: `activity:${sport}`, tracking: 'duration', restSec: 0, sets: [], activity };
}

export function makeWodItem(format: WodFormat = 'amrap'): WorkoutExercise {
  const wod: WodBlock = { format, minutes: format === 'amrap' ? 12 : format === 'emom' ? 10 : undefined, rounds: format === 'rounds' ? 3 : undefined, items: [] };
  return { uid: uid(), exerciseId: 'wod', tracking: 'reps', restSec: 0, sets: [], wod };
}

const ACT: Record<string, string> = { run: 'Corsa', bike: 'Bici', row: 'Vogatore' };

export function runTypeLabel(p: RunPreset): string {
  const a = p.activity ?? 'run';
  if (p.type === 'steady') return a === 'run' ? 'Corsa continua' : a === 'bike' ? 'Bici continua' : 'Vogatore continuo';
  return a === 'run' ? 'Fartlek' : `Intervalli ${ACT[a].toLowerCase()}`;
}
export function runModeLabel(p: RunPreset): string {
  const a = p.activity ?? 'run';
  if (a === 'row') return 'vogatore';
  if (a === 'bike') return p.mode === 'treadmill' ? 'rulli' : 'strada';
  return p.mode === 'treadmill' ? 'tapis roulant' : 'all\'aperto';
}
/** Nome dell'attrezzo al chiuso, per i selettori. */
export const machineLabel = (a: RunPreset['activity']) => (a === 'bike' ? 'Rulli' : a === 'row' ? 'Vogatore' : 'Tapis roulant');

export const WOD_FORMAT_LABEL: Record<WodFormat, string> = { amrap: 'AMRAP', emom: 'EMOM', fortime: 'For Time', rounds: 'Round' };
export const WOD_FORMAT_HINT: Record<WodFormat, string> = {
  amrap: 'Più giri possibili nel tempo stabilito',
  emom: 'All\'inizio di ogni minuto, i movimenti in elenco',
  fortime: 'Completa tutto il prima possibile',
  rounds: 'Un numero fisso di giri, a tempo',
};

/** "AMRAP 12 min", "EMOM 10 min", "For Time (max 20 min)", "5 round" */
export function wodSummary(w: WodBlock): string {
  switch (w.format) {
    case 'amrap': return `AMRAP ${w.minutes ?? 0} min`;
    case 'emom': return `EMOM ${w.minutes ?? 0} min`;
    case 'fortime': return w.minutes ? `For Time · max ${w.minutes} min` : 'For Time';
    case 'rounds': return `${w.rounds ?? 1} round${w.minutes ? ` · max ${w.minutes} min` : ''}`;
  }
}

/** Titolo di un blocco non di esercizio. */
export function blockTitle(e: AnyItem): string {
  if (e.run) return e.run.preset.name;
  if (e.activity) return activityTitle(e.activity.sport, e.activity.fields);
  if (e.wod) return e.wod.name?.trim() || wodSummary(e.wod);
  return '';
}

/** Preset aggiornato se esiste ancora, altrimenti la copia salvata nel blocco. */
export async function resolvePreset(block: RunBlock): Promise<RunPreset> {
  return (await db.runPresets.get(block.presetId)) ?? block.preset;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "4 esercizi · 1 corsa · 1 WOD · Calcio" */
export function itemsSummary(items: AnyItem[]): string {
  const ex = items.filter((e) => blockKind(e) === 'strength').length;
  const runs = items.filter((e) => e.run).length;
  const wods = items.filter((e) => e.wod).length;
  const acts = items.filter((e) => e.activity);
  const parts: string[] = [];
  if (ex || !items.length) parts.push(plural(ex, 'esercizio', 'esercizi'));
  if (runs) parts.push(runs === 1 ? 'intervalli' : `${runs} blocchi a intervalli`);
  if (wods) parts.push(wods === 1 ? 'WOD' : `${wods} WOD`);
  if (acts.length) parts.push(acts.map((a) => activityTitle(a.activity!.sport, a.activity!.fields)).join(', '));
  return parts.join(' · ');
}

/** Un blocco è concluso? (serie tutte fatte, corsa terminata, attività o WOD segnati come fatti) */
export function blockDone(e: SessionExercise, runsByBlock?: Map<string, { endedAt?: number }>): boolean {
  if (e.run) return !!runsByBlock?.get(e.uid)?.endedAt;
  if (e.activity) return !!e.activity.done;
  if (e.wod) return !!e.wod.done;
  return e.sets.length > 0 && e.sets.every((s) => s.done);
}

/** Unità di avanzamento: ogni serie conta 1, ogni blocco non di esercizio conta 1. */
export function progressOf(s: Session, runsByBlock?: Map<string, { endedAt?: number }>): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const e of s.exercises) {
    if (blockKind(e) === 'strength') {
      total += e.sets.length;
      done += e.sets.filter((x) => x.done).length;
    } else {
      total += 1;
      if (blockDone(e, runsByBlock)) done += 1;
    }
  }
  return { done, total };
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
