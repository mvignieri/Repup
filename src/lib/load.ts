import type { RunSession, Session, SportId } from '../db/types';
import { isoWeekday } from './format';

/**
 * Carico di allenamento con il metodo session-RPE (Foster): minuti × fatica percepita (1–10).
 * Mette sulla stessa scala una seduta in palestra, una partita e un'uscita in bici.
 * Le sessioni senza fatica indicata contano per tempo e numero, non per il carico.
 */

/** Sport principale di un allenamento: quello scelto, altrimenti ricavato dai blocchi. */
export function sessionSport(s: { sport?: SportId; exercises: Pick<Session['exercises'][number], 'run' | 'activity' | 'wod'>[] }): SportId {
  if (s.sport) return s.sport;
  const acts = s.exercises.filter((e) => e.activity);
  const strength = s.exercises.some((e) => !e.run && !e.activity && !e.wod);
  if (!strength && acts.length && acts.length === s.exercises.length) return acts[0].activity!.sport;
  if (!strength && s.exercises.some((e) => e.wod)) return 'crossfit';
  if (!strength && s.exercises.length && s.exercises.every((e) => e.run)) return 'run';
  return 'gym';
}

export function sessionDurationSec(s: Pick<Session, 'startedAt' | 'endedAt'>): number {
  return s.endedAt ? Math.max(0, (s.endedAt - s.startedAt) / 1000) : 0;
}

export function sessionLoad(s: Pick<Session, 'startedAt' | 'endedAt' | 'rpe'>): number | undefined {
  if (!s.rpe || !s.endedAt) return undefined;
  return Math.round((sessionDurationSec(s) / 60) * s.rpe);
}

/** Un'attività conclusa, comune a allenamenti e vecchie corse autonome (precedenti alla 0.4). */
export interface ActivityEntry {
  id: string;
  kind: 'session' | 'run';
  name: string;
  sport: SportId;
  startedAt: number;
  durationSec: number;
  load?: number;
  rpe?: number;
}

export function toEntries(sessions: Session[], runs: RunSession[]): ActivityEntry[] {
  const out: ActivityEntry[] = [];
  for (const s of sessions) {
    if (!s.endedAt || s.pending) continue;
    out.push({ id: s.id, kind: 'session', name: s.name, sport: sessionSport(s), startedAt: s.startedAt, durationSec: sessionDurationSec(s), load: sessionLoad(s), rpe: s.rpe });
  }
  // le corse avviate da un allenamento sono già contate nell'allenamento
  for (const r of runs) {
    if (!r.endedAt || r.sessionId) continue;
    out.push({ id: r.id, kind: 'run', name: r.name, sport: 'run', startedAt: r.startedAt, durationSec: r.elapsedSec ?? 0 });
  }
  return out.sort((a, b) => b.startedAt - a.startedAt);
}

export function startOfWeek(d = new Date()): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - (isoWeekday(x) - 1));
  return x.getTime();
}

export interface WeekStats {
  from: number;
  count: number;
  minutes: number;
  load: number;
  /** Allenamenti con fatica indicata, per capire quanto il carico è completo. */
  rated: number;
  bySport: Map<SportId, { count: number; minutes: number; load: number }>;
  days: Set<number>; // giorni ISO (1–7) con almeno un allenamento
}

export function weekStats(entries: ActivityEntry[], from: number): WeekStats {
  const to = from + 7 * 864e5;
  const w: WeekStats = { from, count: 0, minutes: 0, load: 0, rated: 0, bySport: new Map(), days: new Set() };
  for (const e of entries) {
    if (e.startedAt < from || e.startedAt >= to) continue;
    const min = e.durationSec / 60;
    w.count++;
    w.minutes += min;
    w.load += e.load ?? 0;
    if (e.load != null) w.rated++;
    w.days.add(isoWeekday(new Date(e.startedAt)));
    const b = w.bySport.get(e.sport) ?? { count: 0, minutes: 0, load: 0 };
    b.count++;
    b.minutes += min;
    b.load += e.load ?? 0;
    w.bySport.set(e.sport, b);
  }
  return w;
}

/** Ultime n settimane, dalla più vecchia alla corrente. */
export function lastWeeks(entries: ActivityEntry[], n: number, now = new Date()): WeekStats[] {
  const cur = startOfWeek(now);
  return Array.from({ length: n }, (_, i) => weekStats(entries, cur - (n - 1 - i) * 7 * 864e5));
}

/**
 * Confronto del carico della settimana con la media delle 4 precedenti (rapporto acuto/cronico semplificato).
 * Restituisce undefined se mancano dati per un confronto sensato.
 */
export function loadTrend(weeks: WeekStats[]): { ratio: number; avg: number } | undefined {
  if (weeks.length < 2) return undefined;
  const cur = weeks[weeks.length - 1];
  const prev = weeks.slice(-5, -1).filter((w) => w.load > 0);
  if (!prev.length || !cur.load) return undefined;
  const avg = prev.reduce((a, w) => a + w.load, 0) / prev.length;
  return { ratio: cur.load / avg, avg };
}
