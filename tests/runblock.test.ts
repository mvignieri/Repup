import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/db/db', () => ({ db: {}, uid: () => 'u1' }));
import { itemsSummary, makeRunItem } from '../src/lib/runblock';
import { estimateWorkoutSec } from '../src/lib/session';
import type { RunPreset, Workout } from '../src/db/types';

const preset = { id: 'p1', name: 'Fartlek', mode: 'free', totalMin: 25, warmupMin: 5, cooldownMin: 5, slow: { minSec: 60, maxSec: 120 }, fast: { minSec: 30, maxSec: 60 }, speedStep: 0.5, createdAt: 1, updatedAt: 1 } as RunPreset;

describe('blocchi di corsa nelle schede', () => {
  it('crea un blocco con copia del preset e nessuna serie', () => {
    const item = makeRunItem(preset);
    expect(item.exerciseId).toBe('run:p1');
    expect(item.sets).toEqual([]);
    expect(item.run!.preset).toEqual(preset);
    expect(item.run!.preset).not.toBe(preset);
  });

  it('riassume esercizi e corse', () => {
    const ex = { uid: 'a', exerciseId: 'x', tracking: 'reps' as const, restSec: 60, sets: [{ reps: 10 }] };
    expect(itemsSummary([ex, ex, makeRunItem(preset)])).toBe('2 esercizi · intervalli');
    expect(itemsSummary([makeRunItem(preset)])).toBe('intervalli');
    expect(itemsSummary([])).toBe('0 esercizi');
  });

  it('include la durata della corsa nella stima della scheda', () => {
    const w = { id: 'w', name: 'W', exercises: [makeRunItem(preset)], createdAt: 1, updatedAt: 1 } as Workout;
    expect(estimateWorkoutSec(w)).toBe(25 * 60 + 60);
  });
});
