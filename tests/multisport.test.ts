import { describe, expect, it, vi } from 'vitest';
let n = 0;
vi.mock('../src/db/db', () => ({ db: {}, uid: () => `u${++n}`, now: () => Date.now() }));
import { derivedValues, fieldsSummary, activityTitle, fmtPace } from '../src/lib/sports';
import { lastWeeks, loadTrend, sessionLoad, sessionSport, startOfWeek, toEntries, weekStats } from '../src/lib/load';
import { migratePlan, nextPlannedDay, profileMigration, sortPlan } from '../src/lib/plan';
import { blockDone, itemsSummary, makeActivityItem, makeWodItem, progressOf, wodSummary } from '../src/lib/runblock';
import type { Gym, PlanEntry, Profile, RunSession, Session, SessionExercise } from '../src/db/types';

const H = 3600_000;
const sess = (p: Partial<Session>): Session => ({ id: p.id ?? 's', name: 'S', startedAt: 0, exercises: [], createdAt: 0, updatedAt: 0, ...p } as Session);
const strength: SessionExercise = { uid: 'x', exerciseId: 'bench', tracking: 'weight_reps', restSec: 60, sets: [{ reps: 5, weight: 60, done: true }, { reps: 5, weight: 60 }] };
const act = (sport: Parameters<typeof makeActivityItem>[0], done = false): SessionExercise => {
  const a = makeActivityItem(sport, 60);
  return { ...a, activity: { ...a.activity!, done } } as SessionExercise;
};

describe('sport e campi', () => {
  it('calcola velocità e passo da distanza e durata', () => {
    expect(derivedValues('cycling', { km: 30 }, 3600)).toEqual([{ label: 'Velocità media', value: '30 km/h' }]);
    const run = derivedValues('run', { km: '10' }, 50 * 60);
    expect(run[1]).toEqual({ label: 'Passo', value: '5:00 /km' });
    expect(derivedValues('swimming', { metri: 1500 }, 30 * 60)).toEqual([{ label: 'Passo', value: '2:00 /100 m' }]);
    expect(derivedValues('football', { gol: 2 }, 3600)).toEqual([]);
    expect(derivedValues('cycling', { km: 30 }, undefined)).toEqual([]);
  });

  it('riassume i campi compilati e usa la disciplina come titolo', () => {
    expect(fieldsSummary('football', {})).toBe('');
    expect(fieldsSummary('football', { tipo: 'Partita', gol: 2 })).toContain('Partita');
    expect(fieldsSummary('football', { tipo: 'Partita', gol: 2 })).toContain('2');
    expect(activityTitle('martial', { disciplina: 'Judo' })).toBe('Judo');
    expect(activityTitle('other', { attivita: ' Arrampicata ' })).toBe('Arrampicata');
    expect(activityTitle('tennis')).toBe('Tennis');
    expect(fmtPace(65.4)).toBe('1:05');
  });
});

describe('carico e sport di un allenamento', () => {
  it('carico = minuti × fatica, solo se valutato e concluso', () => {
    expect(sessionLoad({ startedAt: 0, endedAt: H, rpe: 7 })).toBe(420);
    expect(sessionLoad({ startedAt: 0, endedAt: H })).toBeUndefined();
    expect(sessionLoad({ startedAt: 0, rpe: 7 })).toBeUndefined();
  });

  it('ricava lo sport dai blocchi', () => {
    expect(sessionSport({ exercises: [strength] })).toBe('gym');
    expect(sessionSport({ exercises: [act('football')] })).toBe('football');
    expect(sessionSport({ exercises: [makeWodItem()] })).toBe('crossfit');
    expect(sessionSport({ exercises: [strength, act('football')] })).toBe('gym');
    expect(sessionSport({ sport: 'tennis', exercises: [strength] })).toBe('tennis');
  });

  it('non conta sessioni in preparazione né corse già dentro un allenamento', () => {
    const runs = [
      { id: 'r1', name: 'R', startedAt: 10, endedAt: 20, elapsedSec: 600 },
      { id: 'r2', name: 'R', startedAt: 10, endedAt: 20, elapsedSec: 600, sessionId: 's1' },
    ] as RunSession[];
    const list = toEntries([sess({ id: 's1', endedAt: H, rpe: 5 }), sess({ id: 's2', pending: true, endedAt: H }), sess({ id: 's3' })], runs);
    expect(list.map((e) => e.id).sort()).toEqual(['r1', 's1']);
  });

  it('settimana e tendenza rispetto alle 4 precedenti', () => {
    const now = new Date(2026, 11, 23, 12); // mercoledì
    const mon = startOfWeek(now);
    expect(new Date(mon).getDay()).toBe(1);
    const e = (daysAgo: number, load: number) => ({ id: String(daysAgo), kind: 'session' as const, name: '', sport: 'gym' as const, startedAt: mon + 3 * H - daysAgo * 864e5, durationSec: 3600, load });
    const entries = [e(0, 600), e(7, 300), e(14, 300), e(21, 300), e(28, 300)];
    const w = weekStats(entries, mon);
    expect(w.count).toBe(1);
    expect(w.load).toBe(600);
    const weeks = lastWeeks(entries, 8, now);
    expect(weeks).toHaveLength(8);
    expect(loadTrend(weeks)).toEqual({ ratio: 2, avg: 300 });
    expect(loadTrend(lastWeeks([e(0, 600)], 8, now))).toBeUndefined();
  });
});

describe('piano settimanale', () => {
  const gym = (id: string, schedule: Gym['schedule']) => ({ id, name: id, equipment: [], schedule, createdAt: 0, updatedAt: 0 } as Gym);

  it('converte i piani delle palestre nel piano unico con il luogo', () => {
    const plan = migratePlan([gym('g1', [{ weekday: 3, kind: 'workout', refId: 'w1' }]), gym('g2', [{ weekday: 1, kind: 'run', refId: 'p1' }])]);
    expect(plan.map((p) => [p.weekday, p.kind, p.refId, p.placeId])).toEqual([[1, 'run', 'p1', 'g2'], [3, 'workout', 'w1', 'g1']]);
  });

  it('migra una sola volta', () => {
    const p = { id: 'me' } as Profile;
    expect(profileMigration(p, [], true)).toEqual({ plan: [], sports: ['gym', 'run'] });
    expect(profileMigration({ ...p, plan: [], sports: ['tennis'] }, [], true)).toBeNull();
  });

  it('ordina per giorno e ora e trova il prossimo giorno in programma', () => {
    const e = (weekday: number, time?: string) => ({ id: `${weekday}${time}`, weekday, kind: 'activity', sport: 'football', time } as PlanEntry);
    expect(sortPlan([e(2, '19:00'), e(2, '07:00'), e(1)]).map((x) => x.id)).toEqual(['1undefined', '207:00', '219:00']);
    expect(nextPlannedDay([e(2), e(5)], 3)).toBe(5);
    expect(nextPlannedDay([e(2)], 3)).toBe(2);
    expect(nextPlannedDay([], 3)).toBeUndefined();
  });
});

describe('blocchi sport e WOD', () => {
  it('avanzamento: serie + un passo per blocco', () => {
    const s = sess({ exercises: [strength, act('football', true), { ...makeWodItem('fortime'), sets: [] } as SessionExercise] });
    expect(progressOf(s)).toEqual({ done: 2, total: 4 });
    expect(blockDone(act('tennis', true))).toBe(true);
    expect(blockDone(strength)).toBe(false);
  });

  it('riassume i blocchi', () => {
    expect(itemsSummary([strength, makeWodItem(), act('football')])).toBe('1 esercizio · WOD · Calcio');
    expect(wodSummary({ format: 'amrap', minutes: 12, items: [] })).toContain('12');
  });
});
