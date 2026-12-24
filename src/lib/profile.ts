import type { Experience, Goal, Sex } from '../db/types';

export const GOALS: { id: Goal; label: string; desc: string; rest: number }[] = [
  { id: 'forza', label: 'Forza', desc: 'Carichi alti, poche ripetizioni (3–6)', rest: 180 },
  { id: 'ipertrofia', label: 'Massa muscolare', desc: 'Ripetizioni medie (8–12)', rest: 90 },
  { id: 'dimagrimento', label: 'Dimagrimento', desc: 'Circuiti e recuperi brevi', rest: 60 },
  { id: 'resistenza', label: 'Resistenza', desc: 'Molte ripetizioni, cardio', rest: 45 },
  { id: 'salute', label: 'Salute e benessere', desc: 'Allenamento equilibrato', rest: 90 },
];

export const EXPERIENCES: { id: Experience; label: string; desc: string }[] = [
  { id: 'principiante', label: 'Principiante', desc: 'Meno di 6 mesi di allenamento' },
  { id: 'intermedio', label: 'Intermedio', desc: 'Da 6 mesi a 2 anni' },
  { id: 'avanzato', label: 'Avanzato', desc: 'Più di 2 anni costanti' },
];

export const SEXES: [Sex, string][] = [['m', 'Uomo'], ['f', 'Donna'], ['x', 'Preferisco non dirlo']];
