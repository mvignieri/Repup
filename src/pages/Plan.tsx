import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PlaceSelect, SportGrid } from '../components/ActivityFields';
import { IChevron, IClipboard, ILibrary, IPlay, IPlus, IRun, PlaceIcon, RunTypeIcon, SPORT_TONE, SportIcon } from '../components/icons';
import { Empty, ProfileButton, Segmented, Sheet, TopBar, UnitInput, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { PlanEntry, RunType, SportId, Weekday } from '../db/types';
import { useProfile } from '../hooks';
import { fmtDuration, fmtNum, isoWeekday } from '../lib/format';
import { WEEKDAYS } from '../lib/i18n';
import { describeEntry, entriesFor, sortPlan } from '../lib/plan';
import { itemsSummary, runModeLabel, runTypeLabel } from '../lib/runblock';
import { estimateWorkoutSec } from '../lib/session';
import { startInterval, startWorkout } from '../lib/start';
import { newPreset } from './RunEdit';

type Tab = 'week' | 'workouts' | 'intervals';
const DAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export default function Plan() {
  const [q, setQ] = useSearchParams();
  const tab = (q.get('tab') as Tab) || 'week';
  const setTab = (t: Tab) => setQ(t === 'week' ? {} : { tab: t }, { replace: true });
  const profile = useProfile();

  return (
    <div className="page">
      <TopBar title="Piano" right={<ProfileButton name={profile?.name} />} />
      <Segmented<Tab> value={tab} options={[['week', 'Settimana'], ['workouts', 'Schede'], ['intervals', 'Intervalli']]} onChange={setTab} />
      {tab === 'week' && <Week />}
      {tab === 'workouts' && <WorkoutList />}
      {tab === 'intervals' && <IntervalList />}
    </div>
  );
}

/* ---------------- programma settimanale ---------------- */

function Week() {
  const profile = useProfile();
  const workouts = useLiveQuery(() => db.workouts.toArray(), []);
  const presets = useLiveQuery(() => db.runPresets.toArray(), []);
  const places = useLiveQuery(() => db.gyms.toArray(), []);
  const [edit, setEdit] = useState<{ entry?: PlanEntry; weekday: Weekday } | null>(null);
  const plan = profile?.plan ?? [];
  const today = isoWeekday() as Weekday;
  const activeDays = new Set(plan.map((e) => e.weekday)).size;

  return (
    <>
      <p className="small muted">
        {plan.length
          ? <>{plan.length} {plan.length === 1 ? 'allenamento' : 'allenamenti'} in {activeDays} {activeDays === 1 ? 'giorno' : 'giorni'}. Tocca una voce per modificarla.</>
          : <>Organizza la settimana: per ogni giorno una o più sessioni (una scheda in palestra, l'allenamento al campo, una nuotata…). I giorni vuoti sono di riposo.</>}
      </p>
      {DAYS.map((d) => {
        const list = entriesFor(plan, d);
        return (
          <div key={d} className={`card day-card ${d === today ? 'today' : ''}`}>
            <div className="row between">
              <h3>{WEEKDAYS[d]}{d === today && <span className="tag accent" style={{ marginLeft: 8 }}>Oggi</span>}</h3>
              <button className="icon-btn sm" aria-label={`Aggiungi a ${WEEKDAYS[d]}`} onClick={() => setEdit({ weekday: d })}><IPlus /></button>
            </div>
            {!list.length && <span className="xsmall faint">Riposo</span>}
            {list.map((e) => {
              const info = describeEntry(e, workouts, presets);
              const place = places?.find((p) => p.id === e.placeId);
              return (
                <button key={e.id} className="plan-row" onClick={() => setEdit({ entry: e, weekday: d })}>
                  <span className={`ico sm ${SPORT_TONE[info.sport]}`}><SportIcon sport={info.sport} weight="duotone" /></span>
                  <span className="grow col" style={{ gap: 0 }}>
                    <b className={info.missing ? 'faint' : ''}>{info.title}</b>
                    <span className="xsmall muted">
                      {[e.time, e.plannedMin ? `${e.plannedMin} min` : null, place?.name].filter(Boolean).join(' · ') || (e.kind === 'workout' ? 'Scheda' : e.kind === 'run' ? 'Intervalli' : 'Sessione')}
                    </span>
                  </span>
                  {place && <PlaceIcon kind={place.kind} className="faint" />}
                  <IChevron className="chev" />
                </button>
              );
            })}
          </div>
        );
      })}
      {edit && <PlanEntrySheet entry={edit.entry} weekday={edit.weekday} onClose={() => setEdit(null)} />}
    </>
  );
}

function PlanEntrySheet({ entry, weekday, onClose }: { entry?: PlanEntry; weekday: Weekday; onClose: () => void }) {
  const nav = useNavigate();
  const toast = useToast();
  const profile = useProfile();
  const workouts = useLiveQuery(() => db.workouts.orderBy('name').toArray(), []);
  const presets = useLiveQuery(() => db.runPresets.orderBy('name').toArray(), []);
  const [e, setE] = useState<PlanEntry>(entry ?? { id: uid(), weekday, kind: 'workout' });
  const [all, setAll] = useState(false);

  const persist = async (next: PlanEntry[]) => { await db.profile.update('me', { plan: sortPlan(next), updatedAt: now() }); };
  const others = (profile?.plan ?? []).filter((x) => x.id !== e.id);

  const save = async () => {
    if (e.kind !== 'activity' && !e.refId) return toast(e.kind === 'workout' ? 'Scegli una scheda' : 'Scegli un intervallo');
    if (e.kind === 'activity' && !e.sport) return toast('Scegli lo sport');
    await persist([...others, e]);
    onClose();
  };
  const remove = async () => {
    await persist(others);
    onClose();
  };
  /** Crea la scheda o il preset, salva la voce e apre l'editor. */
  const createAndEdit = async (kind: 'workout' | RunType) => {
    const t = now();
    const refId = uid();
    if (kind === 'workout') await db.workouts.add({ id: refId, name: `Scheda ${WEEKDAYS[e.weekday]}`, exercises: [], createdAt: t, updatedAt: t });
    else await db.runPresets.add({ ...newPreset(kind), id: refId });
    await persist([...others, { ...e, kind: kind === 'workout' ? 'workout' : 'run', refId }]);
    onClose();
    nav(kind === 'workout' ? `/workouts/${refId}?new=1` : `/run/${refId}?back=1`);
  };

  return (
    <Sheet title={entry ? 'Modifica sessione' : `Nuova sessione · ${WEEKDAYS[e.weekday]}`} onClose={onClose}
      footer={<div className="row" style={{ width: '100%' }}>
        {entry && <button className="btn danger" onClick={remove}>Elimina</button>}
        <button className="btn primary grow" onClick={save}>Salva</button>
      </div>}>
      <Segmented<PlanEntry['kind']> value={e.kind} options={[['workout', 'Scheda'], ['activity', 'Sport'], ['run', 'Intervalli']]}
        onChange={(kind) => setE({ ...e, kind, refId: undefined })} />

      {e.kind === 'workout' && (
        <div className="list">
          {workouts?.map((w) => (
            <button key={w.id} className={`list-item ${e.refId === w.id ? 'selected' : ''}`} onClick={() => setE({ ...e, refId: w.id })}>
              <span className="grow col" style={{ gap: 0 }}><b>{w.name}</b><span className="xsmall muted">{itemsSummary(w.exercises)}</span></span>
              {e.refId === w.id && <span className="tag accent">Scelta</span>}
            </button>
          ))}
          <button className="list-item" onClick={() => createAndEdit('workout')}><IPlus /> <span className="grow">Nuova scheda…</span></button>
        </div>
      )}

      {e.kind === 'activity' && (
        <>
          <SportGrid value={e.sport} onPick={(sport: SportId) => setE({ ...e, sport })} includeGym={false} showAll={all} onShowAll={() => setAll(true)} />
          <label className="field">Durata prevista (facoltativa)<UnitInput unit="min" value={e.plannedMin} onChange={(plannedMin) => setE({ ...e, plannedMin })} placeholder="90" /></label>
        </>
      )}

      {e.kind === 'run' && (
        <div className="list">
          {presets?.map((p) => (
            <button key={p.id} className={`list-item ${e.refId === p.id ? 'selected' : ''}`} onClick={() => setE({ ...e, refId: p.id })}>
              <span className="run-badge"><RunTypeIcon preset={p} weight="duotone" /></span>
              <span className="grow col" style={{ gap: 0 }}><b>{p.name}</b><span className="xsmall muted">{runTypeLabel(p)} · {fmtDuration(p.totalMin * 60)}</span></span>
              {e.refId === p.id && <span className="tag accent">Scelto</span>}
            </button>
          ))}
          <button className="list-item" onClick={() => createAndEdit('fartlek')}><IPlus /> <span className="grow">Nuovo fartlek…</span></button>
          <button className="list-item" onClick={() => createAndEdit('steady')}><IPlus /> <span className="grow">Nuova corsa continua…</span></button>
        </div>
      )}

      <div className="grid2">
        <label className="field">Giorno
          <select className="input" value={e.weekday} onChange={(ev) => setE({ ...e, weekday: Number(ev.target.value) as Weekday })}>
            {DAYS.map((d) => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}
          </select>
        </label>
        <label className="field">Ora (facoltativa)<input className="input" type="time" value={e.time ?? ''} onChange={(ev) => setE({ ...e, time: ev.target.value || undefined })} /></label>
      </div>
      <PlaceSelect value={e.placeId} onChange={(placeId) => setE({ ...e, placeId })} />
    </Sheet>
  );
}

/* ---------------- schede ---------------- */

export function WorkoutList() {
  const workouts = useLiveQuery(() => db.workouts.orderBy('updatedAt').reverse().toArray(), []);
  const profile = useProfile();
  const nav = useNavigate();

  const create = async () => {
    const t = now();
    const id = uid();
    await db.workouts.add({ id, name: 'Nuova scheda', exercises: [], createdAt: t, updatedAt: t });
    nav(`/workouts/${id}?new=1`);
  };

  return (
    <>
      <div className="grid2">
        <button className="btn primary" onClick={create}><IPlus /> Nuova scheda</button>
        <Link className="btn" to="/exercises"><ILibrary /> Esercizi</Link>
      </div>
      {workouts?.length === 0 && (
        <Empty icon={<IClipboard weight="duotone" />} title="Nessuna scheda">
          <p className="small">Una scheda è una sequenza di blocchi: esercizi a serie, intervalli di corsa o bici, un WOD, una sessione di sport.</p>
        </Empty>
      )}
      {workouts?.map((w) => (
        <div key={w.id} className="card">
          <Link to={`/workouts/${w.id}`} className="col" style={{ color: 'inherit', gap: 4 }}>
            <div className="row between">
              <h2>{w.name}</h2>
              <IChevron className="chev faint" />
            </div>
            <span className="small muted">
              {itemsSummary(w.exercises)} · ~{fmtDuration(estimateWorkoutSec(w))}
              {w.sharedFrom ? ` · condivisa da ${w.sharedFrom}` : ''}
            </span>
          </Link>
          <button className="btn primary" disabled={!w.exercises.length} onClick={async () => { if (await startWorkout(w, profile)) nav('/session'); }}>
            <IPlay weight="fill" /> Inizia
          </button>
        </div>
      ))}
    </>
  );
}

/* ---------------- intervalli (ex sezione Corsa) ---------------- */

function IntervalList() {
  const presets = useLiveQuery(() => db.runPresets.orderBy('name').toArray(), []);
  const profile = useProfile();
  const nav = useNavigate();

  return (
    <>
      <p className="small muted">Fasi guidate da timer e voce: fartlek (veloce e lento a caso) o ritmo costante, di corsa, in bici o al vogatore.</p>
      <div className="grid2">
        <Link className="btn" to="/run/new"><IPlus /> Fartlek</Link>
        <Link className="btn" to="/run/new?type=steady"><IPlus /> Continuo</Link>
      </div>
      {presets?.length === 0 && <Empty icon={<IRun weight="duotone" />} title="Nessun intervallo salvato" />}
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
              {p.mode === 'treadmill' && p.fast.speedMin != null ? ` @ ${fmtNum(p.fast.speedMin)}–${fmtNum(p.fast.speedMax ?? p.fast.speedMin)} km/h` : ''}
              {' · '}lento {fmtDuration(p.slow.minSec)}–{fmtDuration(p.slow.maxSec)}
            </span>
          )}
          <button className="btn primary" onClick={async () => { if (await startInterval(p, profile)) nav('/session'); }}><IPlay weight="fill" /> Inizia</button>
        </div>
      ))}
    </>
  );
}
