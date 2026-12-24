import { beep, vibrate } from './audio';

/**
 * Vocabolario dei riscontri (suono + vibrazione), proporzionato alla rarità dell'evento:
 * serie fatta < esercizio completato < allenamento completato < record personale.
 * È l'unico punto che li emette, così uno stesso evento non suona due volte.
 * La parte visiva (animazioni, coriandoli) sta nei componenti e rispetta "Riduci movimento".
 */
const chord = (notes: number[], gapMs: number, dur = 140, vol = 0.18) =>
  notes.forEach((f, i) => setTimeout(() => beep(f, dur, vol), i * gapMs));

export const feedback = {
  setDone() {
    vibrate(12);
    beep(1046, 60, 0.1);
  },
  exerciseDone() {
    vibrate([18, 40, 26]);
    chord([784, 1175], 90, 120, 0.14);
  },
  workoutDone() {
    vibrate([30, 60, 30, 60, 60]);
    chord([523, 659, 784, 1046], 110, 180, 0.18);
  },
  personalRecord() {
    vibrate([40, 50, 40, 50, 120]);
    chord([523, 659, 784, 1046, 1318], 95, 220, 0.2);
  },
};

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
