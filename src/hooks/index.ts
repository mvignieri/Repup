import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Exercise } from '../db/types';
import { loadExercises } from '../lib/exercises';
import { prefs } from '../lib/audio';

/** Aggiorna il componente ogni intervalMs: i timer si basano su timestamp, non sul conteggio dei tick. */
export function useNow(intervalMs = 250, active = true): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [intervalMs, active]);
  return now;
}

export function useExercises() {
  const [base, setBase] = useState<Exercise[] | null>(null);
  const custom = useLiveQuery(() => db.customExercises.toArray(), []);
  useEffect(() => { void loadExercises().then(setBase); }, []);
  return useMemo(() => {
    const list = [...(custom ?? []), ...(base ?? [])];
    const byId = new Map(list.map((e) => [e.id, e]));
    return { list, byId, ready: base != null && custom != null };
  }, [base, custom]);
}

export function useProfile() {
  const profile = useLiveQuery(() => db.profile.get('me'), []);
  useEffect(() => {
    if (profile) { prefs.sound = profile.sound; prefs.voice = profile.voice; }
  }, [profile]);
  return profile;
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : initial; } catch { return initial; }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [key, v]);
  return [v, setV] as const;
}
