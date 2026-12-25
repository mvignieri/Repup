import { useEffect, useRef, useState } from 'react';
import type { ActivityBlock, Exercise, SessionExercise, WodBlock } from '../db/types';
import { useNow } from '../hooks';
import { beep, unlockAudio, vibrate } from '../lib/audio';
import { fmtClock, fmtDuration } from '../lib/format';
import { WOD_FORMAT_HINT, wodSummary } from '../lib/runblock';
import { activityTitle, fieldsSummary, sportDef } from '../lib/sports';
import { ActivityFields } from './ActivityFields';
import { ICheck, IClose, IPause, IPlay, IRepeat, IWod, SPORT_TONE, SportIcon } from './icons';
import { DurationInput, NumInput, UnitInput } from './ui';
import { wodItemName, wodItemText } from './WodEditor';

/* ------------------------------------------------------------------ */
/* Sport / cardio / mobilità: cronometro avvia-pausa, campi, fatto     */
/* ------------------------------------------------------------------ */

export function activityElapsed(a: ActivityBlock, at = Date.now()): number {
  return (a.durationSec ?? 0) + (a.timerStartedAt ? Math.max(0, (at - a.timerStartedAt) / 1000) : 0);
}

/**
 * `onChange(patch, starts)`: starts = true quando il patch avvia il cronometro (avvia anche l'allenamento).
 */
export function SessionActivityCard({ ex, onChange, onRemove }: {
  ex: SessionExercise; onChange: (a: ActivityBlock, starts?: boolean) => void; onRemove?: () => void;
}) {
  const a = ex.activity!;
  const running = !!a.timerStartedAt;
  const now = useNow(1000, running);
  const elapsed = activityElapsed(a, now);
  const [details, setDetails] = useState(false);
  const def = sportDef(a.sport);
  const summary = fieldsSummary(a.sport, a.fields);

  const toggle = () => {
    unlockAudio();
    if (running) onChange({ ...a, durationSec: Math.round(elapsed), timerStartedAt: undefined });
    else onChange({ ...a, timerStartedAt: Date.now() }, true);
  };
  const markDone = () => {
    const d = Math.round(elapsed) || (a.plannedMin ? a.plannedMin * 60 : undefined);
    onChange({ ...a, done: true, timerStartedAt: undefined, durationSec: d }, true);
    vibrate([18, 40, 26]);
  };

  return (
    <div className={`card block-card ${a.done ? 'is-done' : ''} ${running ? 'is-live' : ''}`}>
      <div className="row">
        <span className={`ico sm ${SPORT_TONE[a.sport]}`}><SportIcon sport={a.sport} weight="duotone" /></span>
        <div className="grow">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <b>{activityTitle(a.sport, a.fields)}</b>
            {a.done && <span className="done-badge"><ICheck weight="bold" /> Fatto</span>}
          </div>
          <div className="xsmall muted">{a.plannedMin ? `Previsti ${a.plannedMin} min` : 'Sessione di sport'}{summary ? ` · ${summary}` : ''}</div>
        </div>
        {onRemove && !running && <button className="icon-btn sm" aria-label="Rimuovi" onClick={onRemove}><IClose /></button>}
      </div>

      <div className="block-clock">
        <span className={`tnum big-clock ${running ? 'live' : ''}`}>{fmtClock(elapsed)}</span>
        {a.plannedMin && !a.done ? <span className="xsmall faint">su {a.plannedMin} min</span> : null}
      </div>

      {!a.done ? (
        <div className="row">
          <button className={`btn grow ${running ? '' : 'primary'}`} onClick={toggle}>
            {running ? <><IPause weight="fill" /> Pausa</> : <><IPlay weight="fill" /> {elapsed > 0 ? 'Riprendi' : 'Avvia'}</>}
          </button>
          <button className="btn grow" onClick={markDone}><ICheck weight="bold" /> Fatto</button>
        </div>
      ) : (
        <button className="btn sm ghost" onClick={() => onChange({ ...a, done: false })}><IRepeat /> Riapri</button>
      )}

      {(a.done || details) ? (
        <div className="col" style={{ gap: 10 }}>
          {!running && (
            <label className="field">Durata effettiva
              <UnitInput unit="min" value={elapsed ? Math.round(elapsed / 60) : undefined} onChange={(m) => onChange({ ...a, durationSec: m != null ? m * 60 : undefined })} />
            </label>
          )}
          <ActivityFields sport={a.sport} fields={a.fields} durationSec={elapsed || undefined} onChange={(fields) => onChange({ ...a, fields })} />
        </div>
      ) : def.fields.length > 0 && (
        <button className="btn sm ghost" onClick={() => setDetails(true)}>Compila i dettagli ({def.fields.map((f) => f.label.toLowerCase()).slice(0, 3).join(', ')}…)</button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* WOD: AMRAP, EMOM, For Time, Round                                   */
/* ------------------------------------------------------------------ */

export function wodElapsed(w: WodBlock, at = Date.now()): number {
  if (!w.startedAt) return 0;
  return Math.max(0, ((w.endedAt ?? at) - w.startedAt) / 1000);
}

/** Tempo totale previsto (AMRAP / EMOM) o tempo limite (For Time / Round), in secondi. */
const wodLimit = (w: WodBlock) => (w.minutes ? w.minutes * 60 : undefined);

export function SessionWodCard({ ex, byId, onChange, onRemove }: {
  ex: SessionExercise; byId: Map<string, Exercise>; onChange: (w: WodBlock, starts?: boolean) => void; onRemove?: () => void;
}) {
  const w = ex.wod!;
  const running = !!w.startedAt && !w.endedAt;
  const now = useNow(250, running);
  const el = wodElapsed(w, now);
  const limit = wodLimit(w);
  const countdown = w.format === 'amrap' || w.format === 'emom';
  const lastBeep = useRef(-1);

  // fine automatica allo scadere del tempo (AMRAP, EMOM, tempo limite) + beep degli ultimi secondi
  useEffect(() => {
    if (!running || !limit) return;
    const left = Math.ceil(limit - el);
    const minuteLeft = w.format === 'emom' ? Math.ceil(60 - (el % 60)) : left;
    const key = Math.floor(el);
    if (key !== lastBeep.current) {
      lastBeep.current = key;
      if (minuteLeft <= 3 && minuteLeft > 0) beep(660, 120);
      if (w.format === 'emom' && key > 0 && key % 60 === 0 && left > 0) { beep(990, 300, 0.3); vibrate(150); }
    }
    if (el >= limit) {
      beep(990, 500, 0.35);
      vibrate([200, 100, 200]);
      onChange({ ...w, endedAt: w.startedAt! + limit * 1000, result: { ...w.result, timeSec: limit, capped: w.format === 'fortime' || w.format === 'rounds' ? true : undefined } });
    }
  }, [running, el, limit, w, onChange]);

  const start = () => {
    unlockAudio();
    beep(990, 300, 0.3);
    onChange({ ...w, startedAt: Date.now(), endedAt: undefined, result: undefined, done: false }, true);
  };
  const finishNow = () => onChange({ ...w, endedAt: Date.now(), result: { ...w.result, timeSec: Math.round(el) } });
  const roundDone = () => {
    const r = (w.result?.rounds ?? 0) + 1;
    vibrate(20);
    if (w.format === 'rounds' && w.rounds && r >= w.rounds) onChange({ ...w, endedAt: Date.now(), result: { ...w.result, rounds: r, timeSec: Math.round(el) } });
    else onChange({ ...w, result: { ...w.result, rounds: r } });
  };
  const setResult = (patch: NonNullable<WodBlock['result']>) => onChange({ ...w, result: { ...w.result, ...patch } });

  const minute = Math.floor(el / 60) + 1;
  const current = w.format === 'emom' && w.items.length > 1 ? w.items[(minute - 1) % w.items.length] : undefined;
  const shown = countdown && limit ? Math.max(0, limit - el) : el;
  const finished = !!w.endedAt;

  return (
    <div className={`card block-card wod ${w.done ? 'is-done' : ''} ${running ? 'is-live' : ''}`}>
      <div className="row">
        <span className="ico sm lime"><IWod weight="duotone" /></span>
        <div className="grow">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <b>{w.name?.trim() || 'WOD'}</b>
            <span className="tag">{wodSummary(w)}</span>
            {w.done && <span className="done-badge"><ICheck weight="bold" /> Fatto</span>}
          </div>
          <div className="xsmall muted">{WOD_FORMAT_HINT[w.format]}</div>
        </div>
        {onRemove && !running && <button className="icon-btn sm" aria-label="Rimuovi" onClick={onRemove}><IClose /></button>}
      </div>

      <ul className="wod-list">
        {w.items.map((it) => <li key={it.uid} className={current?.uid === it.uid ? 'current' : ''}>{wodItemText(it, byId)}</li>)}
        {!w.items.length && <li className="faint">Nessun movimento indicato</li>}
      </ul>

      {(running || finished) && (
        <div className="block-clock">
          <span className={`tnum big-clock ${running ? 'live' : ''}`}>{fmtClock(shown)}</span>
          <span className="xsmall faint">
            {w.format === 'emom' && running && `Minuto ${minute}${w.minutes ? ` di ${w.minutes}` : ''}${current ? ` · ${wodItemName(current, byId)}` : ''}`}
            {w.format === 'amrap' && running && `Giri: ${w.result?.rounds ?? 0}`}
            {w.format === 'rounds' && running && `Giro ${Math.min((w.result?.rounds ?? 0) + 1, w.rounds ?? 1)} di ${w.rounds ?? 1}`}
            {(w.format === 'fortime' || w.format === 'rounds') && running && limit ? ` · limite ${fmtDuration(limit)}` : ''}
            {finished && 'Concluso'}
          </span>
        </div>
      )}

      {!w.done && !running && !finished && (
        <div className="row">
          <button className="btn primary grow" onClick={start}><IPlay weight="fill" /> Avvia timer</button>
          <button className="btn" onClick={() => onChange({ ...w, done: true }, true)}><ICheck weight="bold" /> Fatto</button>
        </div>
      )}
      {running && (
        <div className="row">
          {(w.format === 'amrap' || w.format === 'rounds') && <button className="btn primary grow" onClick={roundDone}>+1 giro</button>}
          {w.format !== 'amrap' && w.format !== 'emom' && <button className="btn grow" onClick={finishNow}>Finito!</button>}
          {(w.format === 'amrap' || w.format === 'emom') && <button className="btn" onClick={finishNow}>Termina</button>}
        </div>
      )}

      {finished && !w.done && (
        <div className="col" style={{ gap: 10 }}>
          {(w.format === 'fortime' || w.format === 'rounds') && !w.result?.capped && (
            <div className="field"><span>Tempo</span><DurationInput seconds={w.result?.timeSec} onChange={(timeSec) => setResult({ timeSec })} /></div>
          )}
          {(w.format === 'amrap' || w.result?.capped) && (
            <div className="grid2">
              <label className="field">Giri completi<NumInput value={w.result?.rounds} onChange={(rounds) => setResult({ rounds })} /></label>
              <label className="field">Ripetizioni in più<NumInput value={w.result?.reps} onChange={(reps) => setResult({ reps })} /></label>
            </div>
          )}
          {w.result?.capped && <p className="hint">Tempo limite raggiunto: indica fin dove sei arrivato.</p>}
          <div className="row">
            <button className="btn primary grow" onClick={() => onChange({ ...w, done: true })}><ICheck weight="bold" /> Salva risultato</button>
            <button className="btn" onClick={start}><IRepeat /> Rifai</button>
          </div>
        </div>
      )}
      {w.done && (
        <div className="row between">
          <span className="small accent-text">{wodResultText(w)}</span>
          <button className="btn sm ghost" onClick={() => onChange({ ...w, done: false })}><IRepeat /> Riapri</button>
        </div>
      )}
    </div>
  );
}

/** "6:42", "8 giri + 5 rip", "Tempo limite · 4 giri" */
export function wodResultText(w: WodBlock): string {
  const r = w.result;
  if (!r) return w.done ? 'Completato' : '';
  if (w.format === 'amrap' || r.capped) {
    const g = `${r.rounds ?? 0} giri${r.reps ? ` + ${r.reps} rip` : ''}`;
    return r.capped ? `Tempo limite · ${g}` : g;
  }
  if (w.format === 'emom') return `${w.minutes ?? 0} minuti completati`;
  return r.timeSec != null ? fmtClock(r.timeSec) : 'Completato';
}
