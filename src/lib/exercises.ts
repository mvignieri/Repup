import type { Exercise } from '../db/types';

const FEDB_IMG = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

let cache: Exercise[] | null = null;
let loading: Promise<Exercise[]> | null = null;

/** Il JSON (~1 MB) viene caricato in modo lazy: non rallenta l'avvio dell'app. */
export function loadExercises(): Promise<Exercise[]> {
  if (cache) return Promise.resolve(cache);
  loading ??= import('../data/exercises.json').then((m) => (cache = m.default as Exercise[]));
  return loading;
}

export const exerciseName = (e?: Pick<Exercise, 'name' | 'nameIt'>) => (e ? e.nameIt ?? e.name : 'Esercizio sconosciuto');

export function imageUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  return FEDB_IMG + path;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export interface ExerciseFilter {
  q?: string;
  muscle?: string;
  equipment?: string;
  category?: string;
  available?: string[]; // attrezzatura della palestra
}

export function filterExercises(list: Exercise[], f: ExerciseFilter): Exercise[] {
  const q = f.q ? norm(f.q.trim()) : '';
  const words = q.split(/\s+/).filter(Boolean);
  const out = list.filter((e) => {
    if (f.muscle && !e.primary.includes(f.muscle)) return false;
    if (f.equipment && e.equipment !== f.equipment) return false;
    if (f.category && e.category !== f.category) return false;
    if (f.available?.length && e.equipment !== 'body only' && !f.available.includes(e.equipment)) return false;
    if (words.length) {
      const hay = norm(`${e.name} ${e.nameIt ?? ''}`);
      return words.every((w) => hay.includes(w));
    }
    return true;
  });
  if (!q) return out;
  // ranking: prima i nomi che iniziano con la ricerca, poi quelli con una parola che inizia così, poi il resto
  const rank = (e: Exercise) => {
    const it = norm(e.nameIt ?? '');
    const en = norm(e.name);
    if (it.startsWith(q) || en.startsWith(q)) return 0;
    if (` ${it} ${en}`.includes(` ${words[0]}`)) return 1;
    return 2;
  };
  return out.map((e, i) => [rank(e), i, e] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}
