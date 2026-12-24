import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/db/db', () => ({ db: {}, uid: () => 'test-id' }));
import { e1rm, suggestSets } from '../src/lib/progression';
import type { SessionExercise } from '../src/db/types';

const last = (sets: { reps: number; weight: number; done: boolean; target: number }[]): SessionExercise => ({
  uid: 'x', exerciseId: 'e', tracking: 'weight_reps', restSec: 90,
  sets: sets.map((s) => ({ reps: s.reps, weight: s.weight, done: s.done, target: { reps: s.target } })),
});

describe('suggestSets', () => {
  const planned = [{ reps: 10, weight: 50 }, { reps: 10, weight: 50 }];
  it('aumenta il carico se tutte le serie sono state completate', () => {
    const r = suggestSets(planned, 'weight_reps', last([{ reps: 10, weight: 60, done: true, target: 10 }, { reps: 10, weight: 60, done: true, target: 10 }]), 2.5);
    expect(r.map((s) => s.weight)).toEqual([62.5, 62.5]);
  });
  it('mantiene il carico se una serie non è riuscita', () => {
    const r = suggestSets(planned, 'weight_reps', last([{ reps: 10, weight: 60, done: true, target: 10 }, { reps: 7, weight: 60, done: true, target: 10 }]), 2.5);
    expect(r.map((s) => s.weight)).toEqual([60, 60]);
  });
  it('senza storico usa la scheda', () => {
    expect(suggestSets(planned, 'weight_reps', undefined, 2.5)).toEqual(planned);
  });
  it('le serie di riscaldamento non vengono modificate', () => {
    const r = suggestSets([{ reps: 10, weight: 20, warmup: true }, ...planned], 'weight_reps', last([{ reps: 10, weight: 60, done: true, target: 10 }]), 2.5);
    expect(r[0].weight).toBe(20);
    expect(r[1].weight).toBe(62.5);
  });
});

describe('e1rm', () => {
  it('formula di Epley', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.33, 1);
  });
});
