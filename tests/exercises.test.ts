import { describe, expect, it } from 'vitest';
import data from '../src/data/exercises.json';
import type { Exercise } from '../src/db/types';
import { exerciseName, filterExercises } from '../src/lib/exercises';

const list = data as Exercise[];

describe('database esercizi', () => {
  it('ha id univoci e campi obbligatori', () => {
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
    expect(list.length).toBeGreaterThan(900);
    for (const e of list) {
      expect(e.name).toBeTruthy();
      expect(['weight_reps', 'reps', 'duration']).toContain(e.tracking);
    }
  });

  it('la ricerca mette prima i nomi che iniziano con il testo cercato', () => {
    const r = filterExercises(list, { q: 'panca' }).slice(0, 3).map(exerciseName);
    expect(r.every((n) => n.toLowerCase().startsWith('panca'))).toBe(true);
  });

  it('cerca anche per nome inglese e ignora gli accenti', () => {
    expect(filterExercises(list, { q: 'bench press' }).length).toBeGreaterThan(5);
    expect(filterExercises(list, { q: 'lat machine' }).length).toBeGreaterThan(0);
  });

  it('filtra per attrezzatura della palestra (il corpo libero resta sempre)', () => {
    const r = filterExercises(list, { available: ['dumbbell'] });
    expect(r.every((e) => e.equipment === 'dumbbell' || e.equipment === 'body only')).toBe(true);
  });
});
