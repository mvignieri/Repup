import type { PlanEntry, Profile, RunPreset, SessionExercise, SportId, Workout } from '../db/types';
import { db } from '../db/db';
import { makeActivityItem, makeRunItem } from './runblock';
import { startSession } from './session';
import { sportLabel } from './sports';

/**
 * Tutti i modi di iniziare un allenamento. Ognuno crea un allenamento "in preparazione":
 * la durata parte solo con «Inizia» (o alla prima serie / al primo cronometro avviato).
 */

const asSession = (w: ReturnType<typeof makeRunItem>): SessionExercise => ({ ...w, sets: [] });

export const startFree = (profile?: Profile, placeId?: string) => startSession(undefined, placeId, profile);

export const startWorkout = (w: Workout, profile?: Profile, placeId?: string) => startSession(w, placeId, profile);

export function startActivity(sport: SportId, profile?: Profile, placeId?: string, plannedMin?: number) {
  return startSession(undefined, placeId, profile, { items: [asSession(makeActivityItem(sport, plannedMin))], name: sportLabel(sport), sport });
}

export function startInterval(preset: RunPreset, profile?: Profile, placeId?: string) {
  return startSession(undefined, placeId, profile, { items: [asSession(makeRunItem(preset))], name: preset.name, sport: 'run' });
}

/** Avvia una voce del programma settimanale. Restituisce false se la scheda o il preset non esistono più. */
export async function startPlanEntry(e: PlanEntry, profile?: Profile): Promise<string | null | false> {
  if (e.kind === 'workout') {
    const w = e.refId ? await db.workouts.get(e.refId) : undefined;
    return w ? startWorkout(w, profile, e.placeId) : false;
  }
  if (e.kind === 'run') {
    const p = e.refId ? await db.runPresets.get(e.refId) : undefined;
    return p ? startInterval(p, profile, e.placeId) : false;
  }
  return startActivity(e.sport ?? 'other', profile, e.placeId, e.plannedMin);
}
