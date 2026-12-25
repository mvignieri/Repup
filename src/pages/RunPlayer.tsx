import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Timeline } from '../components/Timeline';
import { confirmAction, Empty, Stat, TopBar } from '../components/ui';
import { db, now } from '../db/db';
import type { RunPhase, RunSession } from '../db/types';
import { useNow } from '../hooks';
import { beep, countdownBeep, speak, unlockAudio, vibrate } from '../lib/audio';
import { estimatedKm, PHASE_LABEL, phaseColor, positionAt } from '../lib/fartlek';
import { fmtClock, fmtDuration, fmtNum } from '../lib/format';
import { activeRun, finishRun, runElapsedSec } from '../lib/session';
import { IBack, IChevron, IFinish, IPause, IPlay, IRun, ISkip, IStop } from '../components/icons';
import { useWakeLock } from '../lib/wakelock';

function spokenDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  const parts = [];
  if (m) parts.push(m === 1 ? 'un minuto' : `${m} minuti`);
  if (s) parts.push(`${s} secondi`);
  return parts.join(' e ');
}

function announce(p: RunPhase) {
  const speed = p.speed != null ? `, ${String(p.speed).replace('.', ' virgola ')} chilometri orari` : '';
  speak(`${PHASE_LABEL[p.kind]}${speed}, per ${spokenDuration(p.durationSec)}`);
}

export default function RunPlayer() {
  const nav = useNavigate();
  const [r, setR] = useState<RunSession | null | undefined>(undefined);
  const [finished, setFinished] = useState<RunSession | null>(null);
  const tick = useNow(200, !!r && !r.pausedAt);
  const lastIndex = useRef<number | null>(null);
  const lastCue = useRef<string>('');
  const finishing = useRef(false);
  useWakeLock(!!r && !r.pausedAt);

  useEffect(() => { void activeRun().then((x) => setR(x ?? null)); }, []);

  const elapsed = r ? runElapsedSec(r, tick) : 0;
  const pos = r ? positionAt(r.phases, elapsed) : null;

  // segnali audio: cambio fase + conto alla rovescia 3-2-1
  useEffect(() => {
    if (!r || !pos || r.pausedAt) return;
    if (pos.done) {
      if (finishing.current) return;
      finishing.current = true;
      void (async () => {
        await finishRun(r, true);
        beep(990, 600, 0.35);
        vibrate([300, 150, 300, 150, 300]);
        speak('Allenamento completato. Ottimo lavoro!');
        setFinished((await db.runs.get(r.id)) ?? null);
        setR(null);
      })();
      return;
    }
    if (lastIndex.current !== pos.index) {
      const first = lastIndex.current === null;
      lastIndex.current = pos.index;
      // al primo render (es. app riaperta) annunciamo solo se la fase è appena iniziata
      if (!first || pos.phaseElapsed < 2) { announce(pos.phase!); if (!first) vibrate(400); }
    }
    const left = Math.ceil(pos.phaseRemaining);
    const key = `${pos.index}:${left}`;
    if (left <= 3 && left >= 1 && lastCue.current !== key) {
      lastCue.current = key;
      countdownBeep(left);
    }
    if (pos.phaseRemaining < 0.25 && lastCue.current !== `${pos.index}:0`) {
      lastCue.current = `${pos.index}:0`;
      countdownBeep(0);
    }
  }, [r, pos]);

  const update = async (patch: Partial<RunSession>) => {
    if (!r) return;
    const v = { ...r, ...patch, updatedAt: now() };
    setR(v);
    await db.runs.put(v);
  };

  if (r === undefined) return null;

  if (finished) {
    const km = estimatedKm(finished.phases, finished.elapsedSec);
    const steadyRun = finished.phases.some((p) => p.kind === 'steady');
    return (
      <div className="run-screen">
        <div className="col grow" style={{ justifyContent: 'center', gap: 24, textAlign: 'center' }}>
          <div className="finish-icon"><IFinish weight="duotone" /></div>
          <h1>{steadyRun ? 'Corsa completata!' : 'Fartlek completato!'}</h1>
          <div className={steadyRun ? 'grid2' : 'grid3'}>
            <Stat value={fmtDuration(finished.elapsedSec ?? 0)} label="Tempo" />
            {!steadyRun && <Stat value={finished.phases.filter((p) => p.kind === 'fast').length} label="Scatti" />}
            <Stat value={km != null ? `${fmtNum(km, 2)} km` : '–'} label="Distanza" />
          </div>
          <textarea className="input" placeholder="Come è andata? (note facoltative)" defaultValue={finished.note}
            onBlur={(e) => db.runs.update(finished.id, { note: e.target.value || undefined })} />
        </div>
        {finished.sessionId
          ? <button className="btn primary block lg" onClick={() => nav('/session', { replace: true })}>Torna all'allenamento <IChevron /></button>
          : <button className="btn primary block lg" onClick={() => nav('/', { replace: true })}>Fatto</button>}
      </div>
    );
  }

  if (r === null || !pos) {
    return (
      <div className="page no-tabs">
        <TopBar title="Corsa" back="/run" />
        <Empty icon={<IRun weight="duotone" />} title="Nessuna corsa in corso"><Link className="btn primary" to="/plan?tab=intervals">Scegli un intervallo</Link></Empty>
      </div>
    );
  }

  const phase = pos.phase!;
  const next = r.phases[pos.index + 1];
  const paused = !!r.pausedAt;
  const km = estimatedKm(r.phases, elapsed);

  const togglePause = () => {
    unlockAudio();
    if (paused) {
      lastIndex.current = pos.index; // nessun annuncio alla ripresa
      void update({ pausedMs: r.pausedMs + (Date.now() - r.pausedAt!), pausedAt: undefined });
      speak('Si riparte');
    } else {
      void update({ pausedAt: Date.now() });
      speechSynthesis?.cancel();
    }
  };
  const skip = () => {
    // anticipa l'inizio della corsa della durata rimanente della fase
    void update({ pausedMs: r.pausedMs - (pos.phaseRemaining * 1000 + 50) });
  };
  const stop = async () => {
    if (!confirmAction('Terminare la corsa adesso? Verrà salvata come interrotta.')) return;
    await finishRun(r, false);
    setFinished((await db.runs.get(r.id)) ?? null);
    setR(null);
  };

  return (
    <div className={`run-screen ${phase.kind}`}>
      <div className="row between">
        <button className="icon-btn" aria-label="Esci" onClick={() => nav(r.sessionId ? '/session' : '/')}><IBack /></button>
        <span className="small muted">{r.name} · fase {pos.index + 1}/{r.phases.length}</span>
        <button className="icon-btn" aria-label="Termina" onClick={stop}><IStop weight="fill" /></button>
      </div>

      <div className="col grow" style={{ justifyContent: 'center', gap: 18 }}>
        <div className={`run-phase ${phase.kind}`}>{PHASE_LABEL[phase.kind]}</div>
        <div className="run-big" style={{ opacity: paused ? 0.4 : 1 }}>{fmtClock(Math.ceil(pos.phaseRemaining))}</div>
        {phase.speed != null && <div className="run-speed">{fmtNum(phase.speed)} <span className="muted" style={{ fontSize: '1rem' }}>km/h</span></div>}
        <div className="progress"><div style={{ width: `${(pos.phaseElapsed / phase.durationSec) * 100}%`, background: phaseColor(phase.kind) }} /></div>
        {next && (
          <div className="center small muted">
            Poi: <b style={{ color: phaseColor(next.kind) }}>{PHASE_LABEL[next.kind]}</b> {fmtDuration(next.durationSec)}
            {next.speed != null ? ` @ ${fmtNum(next.speed)} km/h` : ''}
          </div>
        )}
      </div>

      <Timeline phases={r.phases} elapsed={elapsed} />
      <div className="grid3">
        <Stat value={<span className="tnum">{fmtClock(elapsed)}</span>} label="Trascorso" />
        <Stat value={<span className="tnum">{fmtClock(pos.totalRemaining)}</span>} label="Mancante" />
        {km != null ? <Stat value={`${fmtNum(km, 2)}`} label="km stimati" /> : <Stat value={r.phases.slice(0, pos.index + 1).filter((p) => p.kind === 'fast').length} label="Scatti" />}
      </div>
      <div className="row">
        <button className="btn lg" onClick={skip}>Salta fase <ISkip weight="fill" /></button>
        <button className="btn primary lg grow" onClick={togglePause}>{paused ? <><IPlay weight="fill" /> Riprendi</> : <><IPause weight="fill" /> Pausa</>}</button>
      </div>
      <p className="xsmall faint center">Tieni lo schermo acceso: su iPhone i suoni si fermano se blocchi il telefono.</p>
    </div>
  );
}
