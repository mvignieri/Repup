export function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** "1 h 05 min", "12 min 30 s", "45 s": unità sempre esplicite. */
export function fmtDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m) return ss ? `${m} min ${ss} s` : `${m} min`;
  return `${ss} s`;
}

export const fmtKg = (kg?: number) => (kg == null ? '–' : `${Number(kg.toFixed(2))} kg`);
export const fmtNum = (n: number, d = 1) => n.toLocaleString('it-IT', { maximumFractionDigits: d });

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const isoOf = (ts: number) => todayISO(new Date(ts));

export function fmtDate(isoOrTs: string | number, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = typeof isoOrTs === 'number' ? new Date(isoOrTs) : new Date(isoOrTs + 'T12:00:00');
  return d.toLocaleDateString('it-IT', opts);
}

/** 1 = lunedì ... 7 = domenica */
export const isoWeekday = (d = new Date()) => ((d.getDay() + 6) % 7) + 1;

export function age(birthDate?: string): number | undefined {
  if (!birthDate) return undefined;
  const b = new Date(birthDate + 'T12:00:00');
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

export function bmi(kg?: number, heightCm?: number): number | undefined {
  if (!kg || !heightCm) return undefined;
  const m = heightCm / 100;
  return kg / (m * m);
}

export function bmiLabel(v: number): string {
  if (v < 18.5) return 'sottopeso';
  if (v < 25) return 'normopeso';
  if (v < 30) return 'sovrappeso';
  return 'obesità';
}
