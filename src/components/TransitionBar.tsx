import type { TransitionState } from '../db/types';
import { useNow } from '../hooks';
import { IClose, IPlay } from './icons';
import { fmtClock } from '../lib/format';

/**
 * Dopo l'ultima serie di un esercizio non parte il recupero: serve tempo per cambiare attrezzo.
 * Questa barra misura quel tempo (cronometro in avanti) finché non inizi il prossimo esercizio.
 */
export function TransitionBar({ t, onStart, onDismiss }: { t: TransitionState; onStart: () => void; onDismiss: () => void }) {
  const now = useNow(500);
  const sec = Math.max(0, Math.floor((now - t.startedAt) / 1000));
  return (
    <div className="rest-bar">
      <div className="rest-inner transition">
        <div className="row">
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="eyebrow">Cambio esercizio</div>
            <div className="rest-time">{fmtClock(sec)}</div>
          </div>
          <button className="icon-btn" aria-label="Chiudi senza registrare" onClick={onDismiss}><IClose /></button>
          <button className="btn primary" onClick={onStart}>Inizio <IPlay weight="fill" /></button>
        </div>
        <div className="xsmall muted ellipsis">Prossimo: {t.label}</div>
      </div>
    </div>
  );
}
