import { describe, expect, it } from 'vitest';
import { estimatedKm, generateFartlek, positionAt, type FartlekInput } from '../src/lib/fartlek';

const base: FartlekInput = {
  mode: 'free', totalMin: 30, warmupMin: 5, cooldownMin: 5,
  slow: { minSec: 60, maxSec: 180 }, fast: { minSec: 30, maxSec: 90 }, speedStep: 0.5,
};

const total = (p: { durationSec: number }[]) => p.reduce((s, x) => s + x.durationSec, 0);

describe('generateFartlek', () => {
  it('rispetta sempre il tempo totale', () => {
    for (let seed = 1; seed < 500; seed++) {
      expect(total(generateFartlek(base, seed))).toBe(30 * 60);
      expect(total(generateFartlek({ ...base, totalMin: 17, warmupMin: 0, cooldownMin: 0 }, seed))).toBe(17 * 60);
    }
  });

  it('alterna veloce/lento con riscaldamento e defaticamento ai bordi', () => {
    const p = generateFartlek(base, 42);
    expect(p[0].kind).toBe('warmup');
    expect(p[p.length - 1].kind).toBe('cooldown');
    const core = p.slice(1, -1);
    expect(core[0].kind).toBe('fast');
    core.forEach((ph, i) => i && expect(ph.kind).not.toBe(core[i - 1].kind));
  });

  it('nessuna fase centrale sotto il minimo; solo l\'ultima può superare il massimo (assorbe il resto)', () => {
    for (let seed = 1; seed < 500; seed++) {
      const core = generateFartlek(base, seed).slice(1, -1);
      core.forEach((ph, i) => {
        const r = ph.kind === 'fast' ? base.fast : base.slow;
        const last = i === core.length - 1;
        if (!last) expect(ph.durationSec).toBeLessThanOrEqual(r.maxSec + (ph.kind === 'fast' ? base.slow.minSec : base.fast.minSec));
        if (!last || core.length === 1) expect(ph.durationSec).toBeGreaterThanOrEqual(Math.min(r.minSec, ph.durationSec));
        expect(ph.durationSec % 5).toBe(0);
      });
      // l'ultima fase non è mai una "briciola" più corta del suo minimo, salvo il caso di tempo residuo minimo
      const last = core[core.length - 1];
      const r = last.kind === 'fast' ? base.fast : base.slow;
      expect(last.durationSec).toBeGreaterThanOrEqual(Math.min(r.minSec, 30));
    }
  });

  it('è deterministico a parità di seed', () => {
    expect(generateFartlek(base, 7)).toEqual(generateFartlek(base, 7));
    expect(generateFartlek(base, 7)).not.toEqual(generateFartlek(base, 8));
  });

  it('tapis roulant: velocità nei range e arrotondate al passo', () => {
    const tm: FartlekInput = { ...base, mode: 'treadmill', slow: { ...base.slow, speedMin: 7, speedMax: 9 }, fast: { ...base.fast, speedMin: 11, speedMax: 13.5 } };
    for (let seed = 1; seed < 200; seed++) {
      for (const ph of generateFartlek(tm, seed)) {
        expect(ph.speed).toBeDefined();
        const [lo, hi] = ph.kind === 'fast' ? [11, 13.5] : [7, 9];
        expect(ph.speed!).toBeGreaterThanOrEqual(lo);
        expect(ph.speed!).toBeLessThanOrEqual(hi);
        expect((ph.speed! * 2) % 1).toBe(0);
      }
    }
    expect(estimatedKm(generateFartlek(tm, 1))).toBeGreaterThan(3);
  });

  it('modalità libera: nessuna velocità', () => {
    expect(generateFartlek(base, 3).every((p) => p.speed === undefined)).toBe(true);
  });
});

describe('positionAt', () => {
  const phases = [{ kind: 'fast' as const, durationSec: 30 }, { kind: 'slow' as const, durationSec: 60 }];
  it('trova la fase corrente e i tempi', () => {
    expect(positionAt(phases, 10)).toMatchObject({ index: 0, phaseRemaining: 20, totalRemaining: 80 });
    expect(positionAt(phases, 30)).toMatchObject({ index: 1, phaseElapsed: 0 });
    expect(positionAt(phases, 90).done).toBe(true);
  });
});

describe('corsa continua', () => {
  it('è un\'unica fase a ritmo costante, con riscaldamento e defaticamento opzionali', () => {
    const p = generateFartlek({ ...base, type: 'steady', mode: 'treadmill', steadySpeed: 9.5, slow: { ...base.slow, speedMin: 6 } }, 1);
    expect(p.map((x) => x.kind)).toEqual(['warmup', 'steady', 'cooldown']);
    expect(p[1]).toEqual({ kind: 'steady', durationSec: 20 * 60, speed: 9.5 });
    expect(total(p)).toBe(30 * 60);
    const free = generateFartlek({ ...base, type: 'steady', warmupMin: 0, cooldownMin: 0 }, 1);
    expect(free).toEqual([{ kind: 'steady', durationSec: 30 * 60, speed: undefined }]);
  });
});
