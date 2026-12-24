import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { Empty, TopBar } from '../components/ui';
import { db } from '../db/db';
import { useLocalStorage } from '../hooks';
import { estimatedKm } from '../lib/fartlek';
import { fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { startRun } from '../lib/session';
import { IChevron, IClose, IFartlek, IFinish, IPlay, IRun, IStop, RunTypeIcon } from '../components/icons';
import { runModeLabel, runTypeLabel } from '../lib/runblock';

export default function Run() {
  const presets = useLiveQuery(() => db.runPresets.orderBy('name').toArray(), []);
  const runs = useLiveQuery(() => db.runs.orderBy('startedAt').reverse().limit(10).toArray(), []);
  const [gymId] = useLocalStorage<string | null>('currentGym', null);
  const nav = useNavigate();
  const active = runs?.find((r) => !r.endedAt);

  return (
    <div className="page">
      <TopBar title="Corsa" />
      {active && <button className="banner" onClick={() => nav('/run/play')}><span className="live-dot" /><span className="grow">Corsa in corso · {active.name}</span>Riprendi <IChevron /></button>}
      <div className="quick">
        <Link to="/run/new"><span className="ico orange"><IFartlek weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Nuovo fartlek</b><span className="xsmall muted">Veloce e lento a caso</span></span></Link>
        <Link to="/run/new?type=steady"><span className="ico violet"><IRun weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Corsa continua</b><span className="xsmall muted">Ritmo costante</span></span></Link>
      </div>
      {presets?.length === 0 && (
        <Empty icon={<IRun weight="duotone" />} title="Nessuna corsa salvata">
          <p className="small">Il fartlek alterna fasi veloci e lente in modo casuale; la corsa continua tiene un ritmo costante. Timer e voce ti guidano, all'aperto o sul tapis roulant.</p>
        </Empty>
      )}
      {!!presets?.length && <div className="section-title"><h2>Le tue corse</h2></div>}
      {presets?.map((p) => (
        <div key={p.id} className={`card run-card ${p.type === 'steady' ? 'steady' : 'fartlek'}`}>
          <Link to={`/run/${p.id}`} className="row" style={{ color: 'inherit' }}>
            <span className="run-badge lg"><RunTypeIcon preset={p} weight="duotone" /></span>
            <div className="grow">
              <h2>{p.name}</h2>
              <span className="xsmall muted">{runTypeLabel(p)} · {runModeLabel(p)} · {fmtDuration(p.totalMin * 60)}</span>
            </div>
            <IChevron className="faint" />
          </Link>
          {p.type !== 'steady' && (
            <span className="small muted">
              Veloce {fmtDuration(p.fast.minSec)}–{fmtDuration(p.fast.maxSec)}
              {p.mode === 'treadmill' ? ` @ ${fmtNum(p.fast.speedMin!)}–${fmtNum(p.fast.speedMax!)} km/h` : ''}
              {' · '}lento {fmtDuration(p.slow.minSec)}–{fmtDuration(p.slow.maxSec)}
              {p.mode === 'treadmill' ? ` @ ${fmtNum(p.slow.speedMin!)}–${fmtNum(p.slow.speedMax!)} km/h` : ''}
            </span>
          )}
          {p.type === 'steady' && p.mode === 'treadmill' && p.steadySpeed != null && <span className="small muted">Velocità {fmtNum(p.steadySpeed)} km/h</span>}
          <div className="row">
            <Link className="btn grow" to={`/run/${p.id}`}>Anteprima</Link>
            <button className="btn primary grow" onClick={async () => { if (await startRun(p, gymId ?? undefined)) nav('/run/play'); }}><IPlay weight="fill" /> Via</button>
          </div>
        </div>
      ))}

      {!!runs?.filter((r) => r.endedAt).length && (
        <>
          <div className="section-title"><h2>Ultime corse</h2></div>
          <div className="list">
            {runs.filter((r) => r.endedAt).map((r) => {
              const km = estimatedKm(r.phases, r.elapsedSec);
              return (
                <div key={r.id} className="list-item" style={{ cursor: 'default' }}>
                  <div className={`thumb placeholder ico ${r.completed ? 'lime' : ''}`} style={{ width: 40, height: 40 }}>{r.completed ? <IFinish weight="duotone" /> : <IStop weight="duotone" />}</div>
                  <div className="grow">
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div className="xsmall faint">{fmtDate(r.startedAt)} · {fmtDuration(r.elapsedSec ?? 0)}{km ? ` · ~${fmtNum(km, 2)} km` : ''}</div>
                  </div>
                  <button className="icon-btn sm" aria-label="Elimina" onClick={() => window.confirm('Eliminare questa corsa dallo storico?') && db.runs.delete(r.id)}><IClose /></button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
