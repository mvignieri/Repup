import { useEffect, useRef } from 'react';
import type { RestState } from '../db/types';
import { useNow } from '../hooks';
import { countdownBeep, speak } from '../lib/audio';
import { ITimer } from './icons';
import { fmtClock } from '../lib/format';

const R = 27;
const C = 2 * Math.PI * R;

/**
 * Barra fissa in basso con il conto alla rovescia del recupero (basata sul timestamp endsAt).
 * L'anello cambia colore alle stesse soglie dei suoni: ambra negli ultimi 10 s, rosso negli ultimi 3 (beep 3-2-1).
 */
export function RestTimer({ rest, onChange }: { rest: RestState; onChange: (r: RestState | undefined) => void }) {
  const now = useNow(200);
  const remainingMs = rest.endsAt - now;
  const remaining = Math.ceil(remainingMs / 1000);
  const lastCue = useRef<number | null>(null);

  useEffect(() => {
    if (remaining <= 3 && remaining >= 0 && lastCue.current !== remaining) {
      // se l'app torna in primo piano dopo molto tempo non suoniamo il conto alla rovescia arretrato
      if (remainingMs > -1500) countdownBeep(remaining);
      lastCue.current = remaining;
      if (remaining === 0) {
        if (remainingMs > -1500) speak(`Recupero finito. ${rest.label}`);
        setTimeout(() => onChange(undefined), 800);
      }
    }
    if (remaining < 0 && lastCue.current !== 0) onChange(undefined);
  }, [remaining, remainingMs, rest.label, onChange]);

  const frac = Math.max(0, Math.min(1, remainingMs / (rest.durationSec * 1000)));
  const level = remaining <= 3 ? 'hot' : remaining <= 10 ? 'warn' : '';
  const add = (s: number) => onChange({ ...rest, endsAt: Math.max(Date.now() + 1000, rest.endsAt + s * 1000), durationSec: Math.max(1, rest.durationSec + s) });

  return (
    <div className="rest-bar">
      <div className="rest-inner">
        <div className="row">
          <div className={`ring ${level}`}>
            <svg viewBox="0 0 64 64"><circle className="track" cx="32" cy="32" r={R} /><circle className="bar" cx="32" cy="32" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - frac)} /></svg>
            <span><ITimer weight="duotone" /></span>
          </div>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="eyebrow">Recupero</div>
            <div className={`rest-time ${level}`}>{remaining > 0 ? fmtClock(remaining) : 'Vai!'}</div>
          </div>
          <div className="col" style={{ gap: 6 }}>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm" onClick={() => add(-15)}>-15 s</button>
              <button className="btn sm" onClick={() => add(15)}>+15 s</button>
            </div>
            <button className="btn sm primary" onClick={() => onChange(undefined)}>Salta</button>
          </div>
        </div>
        <div className="xsmall muted ellipsis">Prossima: {rest.label}</div>
      </div>
    </div>
  );
}
