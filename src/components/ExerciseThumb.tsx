import { useEffect, useState } from 'react';
import type { Exercise } from '../db/types';
import { IWorkout } from './icons';
import { exerciseName, imageUrl } from '../lib/exercises';

export function ExerciseThumb({ ex, size = 52 }: { ex?: Exercise; size?: number }) {
  const [err, setErr] = useState(false);
  const src = imageUrl(ex?.images[0]);
  if (!src || err) return <div className="thumb placeholder" style={{ width: size, height: size }}><IWorkout weight="duotone" /></div>;
  return <img className="thumb" style={{ width: size, height: size }} src={src} alt="" loading="lazy" onError={() => setErr(true)} />;
}

/** Alterna le immagini (posizione iniziale/finale) come una piccola animazione. */
export function ExerciseAnimation({ ex }: { ex: Exercise }) {
  const [i, setI] = useState(0);
  const imgs = ex.images.map(imageUrl).filter(Boolean) as string[];
  useEffect(() => {
    if (imgs.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % imgs.length), 1100);
    return () => clearInterval(t);
  }, [imgs.length]);
  if (!imgs.length) return null;
  return <img className="ex-img" src={imgs[i]} alt={exerciseName(ex)} />;
}
