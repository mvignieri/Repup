import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Timeline } from '../components/Timeline';
import { confirmAction, DurationInput, Segmented, Stat, TopBar, UnitInput, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { IntervalActivity, PhaseRange, RunMode, RunPreset, RunType } from '../db/types';
import { useProfile } from '../hooks';
import { estimatedKm, generateFartlek, PHASE_LABEL, summarize } from '../lib/fartlek';
import { fmtDuration, fmtNum } from '../lib/format';
import { machineLabel, runTypeLabel } from '../lib/runblock';
import { startInterval } from '../lib/start';
import { IDice, IFartlek, IOutdoor, IPlay, IRun, ITreadmill, IWarning, SportIcon } from '../components/icons';
import { Boat } from '@phosphor-icons/react';
import { shareLink, shareOrCopy } from '../lib/share';

export function newPreset(type: RunType = 'fartlek'): RunPreset {
  const t = now();
  return {
    id: uid(), name: type === 'steady' ? 'Corsa 30 min' : 'Fartlek 30 min', type, mode: 'free', totalMin: 30,
    warmupMin: type === 'steady' ? 0 : 5, cooldownMin: type === 'steady' ? 0 : 5, steadySpeed: 9,
    slow: { minSec: 60, maxSec: 180, speedMin: 7, speedMax: 9 },
    fast: { minSec: 30, maxSec: 90, speedMin: 11, speedMax: 13 },
    speedStep: 0.5, createdAt: t, updatedAt: t,
  };
}

export function validatePreset(p: RunPreset): string[] {
  const errs: string[] = [];
  if (p.totalMin <= 0) errs.push('Il tempo totale deve essere maggiore di zero.');
  if (p.warmupMin + p.cooldownMin >= p.totalMin) errs.push('Riscaldamento + defaticamento superano il tempo totale.');
  if (p.type === 'steady') {
    if (p.mode === 'treadmill' && !p.steadySpeed) errs.push('Imposta la velocità della corsa.');
    return errs;
  }
  for (const [k, r] of [['lenta', p.slow], ['veloce', p.fast]] as const) {
    if (r.minSec <= 0) errs.push(`Durata minima della fase ${k} mancante.`);
    if (r.minSec > r.maxSec) errs.push(`Fase ${k}: il minimo supera il massimo.`);
    if (p.mode === 'treadmill') {
      if (r.speedMin == null || r.speedMax == null) errs.push(`Fase ${k}: imposta il range di velocità.`);
      else if (r.speedMin > r.speedMax) errs.push(`Fase ${k}: velocità minima maggiore della massima.`);
    }
  }
  if (p.mode === 'treadmill' && p.slow.speedMax != null && p.fast.speedMin != null && p.slow.speedMax >= p.fast.speedMin) {
    errs.push('Le velocità lente si sovrappongono a quelle veloci.');
  }
  return errs;
}

function RangeEditor({ title, color, range, onChange, treadmill }: { title: ReactNode; color: string; range: PhaseRange; onChange: (r: PhaseRange) => void; treadmill: boolean }) {
  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ color }}>{title}</h3>
        <span className="tag">da {fmtDuration(range.minSec)} a {fmtDuration(range.maxSec)}</span>
      </div>
      <div className="grid2">
        <div className="field"><span>Durata minima</span><DurationInput seconds={range.minSec} onChange={(v) => onChange({ ...range, minSec: v ?? 0 })} /></div>
        <div className="field"><span>Durata massima</span><DurationInput seconds={range.maxSec} onChange={(v) => onChange({ ...range, maxSec: v ?? 0 })} /></div>
      </div>
      {treadmill && (
        <div className="grid2">
          <div className="field"><span>Velocità minima</span><UnitInput unit="km/h" value={range.speedMin} step={0.1} onChange={(v) => onChange({ ...range, speedMin: v })} /></div>
          <div className="field"><span>Velocità massima</span><UnitInput unit="km/h" value={range.speedMax} step={0.1} onChange={(v) => onChange({ ...range, speedMax: v })} /></div>
        </div>
      )}
    </div>
  );
}

export default function RunEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();
  const profile = useProfile();
  const existing = useLiveQuery(() => (isNew ? undefined : db.runPresets.get(id!)), [id]);
  const [p, setP] = useState<RunPreset | null>(null);
  const [seed, setSeed] = useState(() => Date.now());
  const [params] = useSearchParams();
  const fromGym = params.has('back');

  useEffect(() => {
    if (p) return;
    if (isNew) setP(newPreset(params.get('type') === 'steady' ? 'steady' : 'fartlek'));
    else if (existing) setP(existing);
  }, [existing, isNew, p]);

  const errors = useMemo(() => (p ? validatePreset(p) : []), [p]);
  const phases = useMemo(() => (p && !errors.length ? generateFartlek(p, seed) : []), [p, errors, seed]);
  if (!p) return null;

  const sum = summarize(phases);
  const km = estimatedKm(phases);
  const treadmill = p.mode === 'treadmill';
  const steady = p.type === 'steady';
  const activity = p.activity ?? 'run';
  const setActivity = (a: IntervalActivity) => setP({ ...p, activity: a, mode: a === 'row' ? 'free' : p.mode });

  const save = async (silent = false) => {
    await db.runPresets.put({ ...p, name: p.name.trim() || runTypeLabel(p), updatedAt: now() });
    if (!silent) { toast('Intervalli salvati'); if (fromGym) nav(-1); else nav('/plan?tab=intervals', { replace: true }); }
  };
  /** Avvia come allenamento (in preparazione): la durata parte con «Avvia» sul blocco. */
  const start = async () => {
    await save(true);
    if (await startInterval(p, profile)) nav('/session');
  };
  const remove = async () => {
    if (!confirmAction(`Eliminare "${p.name}"?`)) return;
    await db.runPresets.delete(p.id);
    const me = await db.profile.get('me');
    if (me?.plan?.some((e) => e.refId === p.id)) await db.profile.update('me', { plan: me.plan.filter((e) => e.refId !== p.id), updatedAt: now() });
    nav('/plan?tab=intervals', { replace: true });
  };
  const share = async () => {
    const url = await shareLink({ v: 1, type: 'run', from: (await db.profile.get('me'))?.name, preset: p });
    if ((await shareOrCopy(`${runTypeLabel(p)} "${p.name}"`, url)) === 'copied') toast('Link copiato negli appunti');
  };

  return (
    <div className="page">
      <TopBar title={isNew ? (steady ? 'Nuovo continuo' : 'Nuovo fartlek') : p.name} back={fromGym ? true : '/plan?tab=intervals'} right={<button className="btn sm" onClick={() => save()}>Salva</button>} />
      <div className="card">
        <label className="field">Nome<input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
        <Segmented<IntervalActivity> value={activity} options={[['run', <><IRun /> Corsa</>], ['bike', <><SportIcon sport="cycling" /> Bici</>], ['row', <><Boat /> Vogatore</>]]} onChange={setActivity} />
        <Segmented<RunType> value={p.type ?? 'fartlek'} options={[['fartlek', <><IFartlek /> Fartlek</>], ['steady', <><IRun /> Continuo</>]]} onChange={(type) => setP({ ...p, type })} />
        {activity !== 'row' && (
          <Segmented<RunMode> value={p.mode} options={[['free', <><IOutdoor /> {activity === 'bike' ? 'Strada' : 'All\'aperto'}</>], ['treadmill', <><ITreadmill /> {machineLabel(activity)}</>]]} onChange={(mode) => setP({ ...p, mode })} />
        )}
        {activity === 'row' && <p className="hint">Al vogatore le fasi sono guidate da tempo e intensità percepita: niente velocità.</p>}
        <div className="grid3">
          <div className="field"><span>Totale</span><UnitInput unit="min" value={p.totalMin} onChange={(v) => setP({ ...p, totalMin: v ?? 0 })} /></div>
          <div className="field"><span>Riscaldam.</span><UnitInput unit="min" value={p.warmupMin} onChange={(v) => setP({ ...p, warmupMin: v ?? 0 })} /></div>
          <div className="field"><span>Defaticam.</span><UnitInput unit="min" value={p.cooldownMin} onChange={(v) => setP({ ...p, cooldownMin: v ?? 0 })} /></div>
        </div>
        <p className="hint">Riscaldamento e defaticamento sono a ritmo lento e sono compresi nel tempo totale. Metti 0 per non usarli.</p>
        {steady && treadmill && (
          <div className="field"><span>Velocità</span><UnitInput unit="km/h" value={p.steadySpeed} step={0.1} onChange={(v) => setP({ ...p, steadySpeed: v })} /></div>
        )}
      </div>

      {!steady && <RangeEditor title={<><IFartlek weight="fill" /> Fase veloce</>} color="var(--fast)" range={p.fast} treadmill={treadmill} onChange={(fast) => setP({ ...p, fast })} />}
      {(!steady || (treadmill && p.warmupMin + p.cooldownMin > 0)) && (steady
        ? <div className="card tight"><p className="small muted">Riscaldamento e defaticamento al chiuso usano la velocità minima della fase lenta.</p>
            <div className="field"><span>Velocità riscaldamento / defaticamento</span><UnitInput unit="km/h" value={p.slow.speedMin} step={0.1} onChange={(v) => setP({ ...p, slow: { ...p.slow, speedMin: v } })} /></div></div>
        : <RangeEditor title={<><IRun /> Fase lenta</>} color="var(--slow)" range={p.slow} treadmill={treadmill} onChange={(slow) => setP({ ...p, slow })} />)}
      {treadmill && !steady && (
        <div className="card tight">
          <label className="field">Arrotonda le velocità a
            <select className="input" value={p.speedStep} onChange={(e) => setP({ ...p, speedStep: Number(e.target.value) })}>
              <option value={0.1}>0,1 km/h</option><option value={0.5}>0,5 km/h</option><option value={1}>1 km/h</option>
            </select>
          </label>
        </div>
      )}

      {errors.length > 0 ? (
        <div className="card tight" style={{ borderColor: '#5a2a2d' }}>{errors.map((e) => <p key={e} className="small" style={{ color: 'var(--danger)' }}><IWarning /> {e}</p>)}</div>
      ) : (
        <div className="card">
          <div className="row between">
            <h3>Anteprima</h3>
            {!steady && <button className="btn sm" onClick={() => setSeed(Date.now())}><IDice /> Rigenera</button>}
          </div>
          <Timeline phases={phases} />
          <div className="grid3">
            {steady ? <Stat value={fmtDuration(sum.totalSec)} label="Totale" /> : <Stat value={sum.fastCount} label="Scatti" />}
            {steady ? <Stat value={p.steadySpeed && treadmill ? `${fmtNum(p.steadySpeed)} km/h` : '–'} label="Velocità" /> : <Stat value={fmtDuration(sum.fastSec)} label="Veloce" />}
            {km != null ? <Stat value={`${fmtNum(km, 1)} km`} label="Distanza" /> : <Stat value={fmtDuration(sum.slowSec)} label="Lento" />}
          </div>
          <details>
            <summary className="small muted" style={{ cursor: 'pointer' }}>Mostra tutte le {phases.length} fasi</summary>
            <div className="col" style={{ marginTop: 8 }}>
              {phases.map((ph, i) => (
                <div key={i} className="row between small">
                  <span><span className={`tag ${ph.kind === 'fast' ? 'fast' : ph.kind === 'steady' ? 'steady' : 'slow'}`}>{PHASE_LABEL[ph.kind]}</span></span>
                  <span className="tnum">{fmtDuration(ph.durationSec)}{ph.speed != null ? ` · ${fmtNum(ph.speed)} km/h` : ''}</span>
                </div>
              ))}
            </div>
          </details>
        </div>
      )}

      <button className="btn primary block lg" disabled={errors.length > 0} onClick={start}><IPlay weight="fill" /> Inizia</button>
      <div className="row">
        <button className="btn grow" onClick={share}>Condividi</button>
        {!isNew && <button className="btn danger grow" onClick={remove}>Elimina</button>}
      </div>
    </div>
  );
}
