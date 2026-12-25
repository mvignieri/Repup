import { useMemo } from 'react';
import { IBack, IChevron } from './icons';
import { todayISO } from '../lib/format';

export interface DayMarks { w?: boolean; r?: boolean; n?: boolean; b?: boolean }

const DOW = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

export function Calendar({ month, onMonth, selected, onSelect, marks }: {
  month: Date; // qualsiasi giorno del mese mostrato
  onMonth: (d: Date) => void;
  selected: string;
  onSelect: (iso: string) => void;
  marks: Record<string, DayMarks>;
}) {
  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(1 - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);
  const today = todayISO();
  const shift = (n: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <div className="col">
      <div className="row between">
        <button className="icon-btn sm" aria-label="Mese precedente" onClick={() => shift(-1)}><IBack /></button>
        <h3 style={{ textTransform: 'capitalize' }}>{month.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</h3>
        <button className="icon-btn sm" aria-label="Mese successivo" onClick={() => shift(1)}><IChevron /></button>
      </div>
      <div className="cal">
        {DOW.map((d, i) => <div key={i} className="dow">{d}</div>)}
        {days.map((d) => {
          const iso = todayISO(d);
          const m = marks[iso];
          const cls = [d.getMonth() !== month.getMonth() && 'out', iso === today && 'today', iso === selected && 'sel'].filter(Boolean).join(' ');
          return (
            <button key={iso} className={cls} onClick={() => onSelect(iso)} aria-label={iso}>
              {d.getDate()}
              <span className="dots">
                {m?.w && <span className="dot w" />}
                {m?.r && <span className="dot r" />}
                {m?.n && <span className="dot n" />}
                {m?.b && <span className="dot b" />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="row wrap xsmall muted" style={{ gap: 12 }}>
        <span className="row" style={{ gap: 4 }}><span className="dot w" /> Allenamento</span>
        <span className="row" style={{ gap: 4 }}><span className="dot r" /> Corsa</span>
        <span className="row" style={{ gap: 4 }}><span className="dot n" /> Nota</span>
        <span className="row" style={{ gap: 4 }}><span className="dot b" /> Peso</span>
      </div>
    </div>
  );
}
