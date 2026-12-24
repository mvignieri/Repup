import { useNavigate } from 'react-router-dom';
import type { RunSession, SessionExercise } from '../db/types';
import { fmtDuration } from '../lib/format';
import { IClose, IDone, IFinish, IPlay, IRepeat, IRun, IStop, RunTypeIcon } from './icons';
import { runModeLabel, runTypeLabel } from '../lib/runblock';

/** Blocco di corsa dentro un allenamento: avvio, ripresa, risultato. */
export function SessionRunCard({ ex, run, onStart, onRemove }: { ex: SessionExercise; run?: RunSession; onStart: () => void; onRemove: () => void }) {
  const nav = useNavigate();
  const p = ex.run!.preset;
  const done = !!run?.endedAt;
  const live = run && !run.endedAt;
  return (
    <div className={`card run-card ${p.type === 'steady' ? 'steady' : 'fartlek'} ${done ? 'is-done' : ''}`}>
      <div className="row">
        <span className="run-badge lg">{done ? <IDone weight="fill" className="accent-text" /> : <RunTypeIcon preset={p} weight="duotone" />}</span>
        <div className="grow">
          <div style={{ fontWeight: 700 }}>{p.name}</div>
          <div className="xsmall muted">{runTypeLabel(p)} · {runModeLabel(p)} · {fmtDuration(p.totalMin * 60)}</div>
        </div>
        {!live && <button className="icon-btn sm" aria-label="Rimuovi corsa" onClick={onRemove}><IClose /></button>}
      </div>
      {done && (
        <p className="small">
          {run!.completed ? <><IFinish /> Completata</> : <><IStop /> Interrotta</>} · {fmtDuration(run!.elapsedSec ?? 0)}
        </p>
      )}
      {live && <button className="btn primary block" onClick={() => nav('/run/play')}><IRun weight="fill" /> Corsa in corso · Riprendi</button>}
      {!live && <button className={`btn block ${done ? '' : 'primary'}`} onClick={onStart}>{done ? <><IRepeat /> Ripeti</> : <><IPlay weight="fill" /> Avvia {p.type === 'steady' ? 'corsa' : 'fartlek'}</>}</button>}
    </div>
  );
}
