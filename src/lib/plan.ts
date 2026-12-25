import { uid } from '../db/db';
import type { Gym, PlanEntry, Profile, RunPreset, SportId, Weekday, Workout } from '../db/types';
import { sessionSport } from './load';
import { sportLabel } from './sports';

/**
 * Programma settimanale dell'utente. Fino alla 0.3 il piano stava in ogni palestra (Gym.schedule):
 * alla prima apertura della 0.4 lo convertiamo in Profile.plan, indicando la palestra come luogo.
 */
export function migratePlan(gyms: Gym[]): PlanEntry[] {
  const out: PlanEntry[] = [];
  for (const g of gyms) {
    for (const s of g.schedule ?? []) {
      out.push({ id: uid(), weekday: s.weekday, kind: s.kind, refId: s.refId, placeId: g.id });
    }
  }
  return sortPlan(out);
}

/** Sport da proporre a chi aveva già dati prima della scelta degli sport. */
export function inferSports(hasRuns: boolean): SportId[] {
  return hasRuns ? ['gym', 'run'] : ['gym'];
}

/** Cosa aggiungere al profilo alla prima apertura della 0.4 (o nulla se è già tutto a posto). */
export function profileMigration(profile: Profile, gyms: Gym[], hasRuns: boolean): Partial<Profile> | null {
  const patch: Partial<Profile> = {};
  if (profile.plan === undefined) patch.plan = migratePlan(gyms);
  if (profile.sports === undefined) patch.sports = inferSports(hasRuns);
  return Object.keys(patch).length ? patch : null;
}

export function sortPlan(plan: PlanEntry[]): PlanEntry[] {
  return [...plan].sort((a, b) => a.weekday - b.weekday || (a.time ?? '99').localeCompare(b.time ?? '99'));
}

export const entriesFor = (plan: PlanEntry[] | undefined, d: Weekday) => sortPlan((plan ?? []).filter((e) => e.weekday === d));

/** Prossimo giorno (dopo oggi) con qualcosa in programma. */
export function nextPlannedDay(plan: PlanEntry[] | undefined, today: Weekday): Weekday | undefined {
  for (let i = 1; i <= 7; i++) {
    const d = (((today - 1 + i) % 7) + 1) as Weekday;
    if (entriesFor(plan, d).length) return d;
  }
  return undefined;
}

export interface EntryInfo {
  title: string;
  sport: SportId;
  /** riferimento mancante (scheda o preset eliminati) */
  missing?: boolean;
}

export function describeEntry(e: PlanEntry, workouts: Workout[] | undefined, presets: RunPreset[] | undefined): EntryInfo {
  if (e.kind === 'workout') {
    const w = workouts?.find((x) => x.id === e.refId);
    return { title: w?.name ?? 'Scheda eliminata', sport: w ? sessionSport({ exercises: w.exercises }) : 'gym', missing: !w };
  }
  if (e.kind === 'run') {
    const p = presets?.find((x) => x.id === e.refId);
    return { title: p?.name ?? 'Intervalli eliminati', sport: 'run', missing: !p };
  }
  const sport = e.sport ?? 'other';
  return { title: sportLabel(sport), sport };
}
