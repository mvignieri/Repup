import type { PhaseKind, RunPhase, RunPreset } from '../db/types';

/** PRNG deterministico (mulberry32): stesso seed => stesso piano, utile per "rigenera" e per i test. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROUND_SEC = 5;

function randBetween(r: () => number, min: number, max: number, step: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const steps = Math.floor((hi - lo) / step);
  return Math.round((lo + Math.floor(r() * (steps + 1)) * step) * 100) / 100;
}

export type FartlekInput = Pick<RunPreset, 'mode' | 'totalMin' | 'warmupMin' | 'cooldownMin' | 'slow' | 'fast' | 'speedStep'> & Partial<Pick<RunPreset, 'type' | 'steadySpeed'>>;

/**
 * Genera la sequenza di fasi.
 * - Riscaldamento e defaticamento (opzionali) sono fasi lente fisse, comprese nel tempo totale.
 * - La parte centrale alterna VELOCE/LENTO partendo da veloce, con durate casuali nei range (passo 5″).
 * - Se il tempo rimanente dopo una fase sarebbe più corto del minimo della fase successiva,
 *   viene assorbito dalla fase corrente: così il totale torna sempre esatto e non ci sono fasi "monche".
 * - Sul tapis roulant ogni fase ha una velocità casuale nel suo range, arrotondata a speedStep.
 */
export function generateFartlek(p: FartlekInput, seed = Date.now()): RunPhase[] {
  const r = rng(seed);
  const total = Math.round(p.totalMin * 60);
  const warm = Math.round(p.warmupMin * 60);
  const cool = Math.round(p.cooldownMin * 60);
  const treadmill = p.mode === 'treadmill';
  const step = p.speedStep > 0 ? p.speedStep : 0.5;

  const speedFor = (k: 'slow' | 'fast') => {
    const range = p[k];
    if (!treadmill || range.speedMin == null || range.speedMax == null) return undefined;
    return randBetween(r, range.speedMin, range.speedMax, step);
  };

  const phases: RunPhase[] = [];
  let core = total - warm - cool;
  if (core < 0) core = 0;

  if (warm > 0) phases.push({ kind: 'warmup', durationSec: warm, speed: treadmill ? p.slow.speedMin : undefined });

  // Corsa continua: un'unica fase a ritmo costante.
  if (p.type === 'steady') {
    if (core > 0) phases.push({ kind: 'steady', durationSec: core, speed: treadmill ? p.steadySpeed : undefined });
    if (cool > 0) phases.push({ kind: 'cooldown', durationSec: cool, speed: treadmill ? p.slow.speedMin : undefined });
    return phases;
  }

  let kind: 'slow' | 'fast' = 'fast';
  let remaining = core;
  const minOf = (k: 'slow' | 'fast') => Math.max(ROUND_SEC, Math.round(p[k].minSec));
  const maxOf = (k: 'slow' | 'fast') => Math.max(minOf(k), Math.round(p[k].maxSec));

  while (remaining > 0) {
    let d = randBetween(r, minOf(kind), maxOf(kind), ROUND_SEC);
    if (d >= remaining) d = remaining;
    const next: 'slow' | 'fast' = kind === 'fast' ? 'slow' : 'fast';
    const left = remaining - d;
    if (left > 0 && left < minOf(next)) d = remaining; // assorbe il resto
    phases.push({ kind, durationSec: d, speed: speedFor(kind) });
    remaining -= d;
    kind = next;
  }

  if (cool > 0) phases.push({ kind: 'cooldown', durationSec: cool, speed: treadmill ? p.slow.speedMin : undefined });
  return phases;
}

export interface PhasePosition {
  index: number; // -1 se finito
  phase?: RunPhase;
  phaseElapsed: number;
  phaseRemaining: number;
  totalElapsed: number;
  totalRemaining: number;
  done: boolean;
}

export function positionAt(phases: RunPhase[], elapsedSec: number): PhasePosition {
  const total = phases.reduce((s, p) => s + p.durationSec, 0);
  let acc = 0;
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    if (elapsedSec < acc + p.durationSec) {
      return {
        index: i, phase: p, phaseElapsed: elapsedSec - acc, phaseRemaining: acc + p.durationSec - elapsedSec,
        totalElapsed: elapsedSec, totalRemaining: total - elapsedSec, done: false,
      };
    }
    acc += p.durationSec;
  }
  return { index: -1, phaseElapsed: 0, phaseRemaining: 0, totalElapsed: total, totalRemaining: 0, done: true };
}

export const PHASE_LABEL: Record<PhaseKind, string> = {
  warmup: 'Riscaldamento', slow: 'Lento', fast: 'Veloce', cooldown: 'Defaticamento', steady: 'Corsa',
};

export function summarize(phases: RunPhase[]) {
  const sum = (k: PhaseKind) => phases.filter((p) => p.kind === k).reduce((s, p) => s + p.durationSec, 0);
  return {
    fastCount: phases.filter((p) => p.kind === 'fast').length,
    fastSec: sum('fast'),
    slowSec: sum('slow') + sum('warmup') + sum('cooldown') + sum('steady'),
    totalSec: phases.reduce((s, p) => s + p.durationSec, 0),
  };
}

/** Distanza stimata (solo tapis roulant): somma di velocità × tempo. */
export function estimatedKm(phases: RunPhase[], uptoSec = Infinity): number | undefined {
  if (!phases.some((p) => p.speed != null)) return undefined;
  let km = 0;
  let acc = 0;
  for (const p of phases) {
    const t = Math.max(0, Math.min(p.durationSec, uptoSec - acc));
    km += ((p.speed ?? 0) * t) / 3600;
    acc += p.durationSec;
    if (acc >= uptoSec) break;
  }
  return km;
}

/** Colore della fase (variabili CSS del tema). */
export const phaseColor = (k: PhaseKind) => (k === 'fast' ? 'var(--fast)' : k === 'steady' ? 'var(--steady)' : 'var(--slow)');
