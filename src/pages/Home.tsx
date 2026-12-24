import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { Stat } from '../components/ui';
import { db } from '../db/db';
import type { Gym, ScheduleEntry, Weekday } from '../db/types';
import { useLocalStorage, useProfile } from '../hooks';
import { fmtDuration, fmtNum, isoWeekday } from '../lib/format';
import { WEEKDAYS, WEEKDAYS_SHORT } from '../lib/i18n';
import { itemsSummary, runModeLabel, runTypeLabel } from '../lib/runblock';
import { ICheck, IChevron, IDone, IFartlek, IFire, IGym, ILibrary, INote, IPlay, IProfile, IRest, IRun, ITimer, IWeight, IWorkout, RunTypeIcon } from '../components/icons';
import { InstallCard } from '../components/InstallCard';
import { estimateWorkoutSec, startRun, startSession } from '../lib/session';

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? 'Buonanotte' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
}

function startOfWeek(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (isoWeekday(d) - 1));
  return d.getTime();
}

export default function Home() {
  const nav = useNavigate();
  const profile = useProfile();
  const [gymId, setGymId] = useLocalStorage<string | null>('currentGym', null);
  const gyms = useLiveQuery(() => db.gyms.orderBy('name').toArray(), []);
  const workouts = useLiveQuery(() => db.workouts.toArray(), []);
  const presets = useLiveQuery(() => db.runPresets.toArray(), []);
  const active = useLiveQuery(async () => ({
    session: (await db.sessions.orderBy('startedAt').reverse().limit(5).toArray()).find((s) => !s.endedAt),
    run: (await db.runs.orderBy('startedAt').reverse().limit(5).toArray()).find((r) => !r.endedAt),
  }), []);
  const week = useLiveQuery(async () => {
    const from = startOfWeek();
    const s = await db.sessions.where('startedAt').aboveOrEqual(from).toArray();
    const r = await db.runs.where('startedAt').aboveOrEqual(from).toArray();
    const done = new Set([...s.filter((x) => x.endedAt), ...r.filter((x) => x.endedAt)].map((x) => isoWeekday(new Date(x.startedAt))));
    const minutes = [...s.filter((x) => x.endedAt).map((x) => (x.endedAt! - x.startedAt) / 60000), ...r.filter((x) => x.endedAt).map((x) => (x.elapsedSec ?? 0) / 60)].reduce((a, b) => a + b, 0);
    return { count: s.filter((x) => x.endedAt).length + r.filter((x) => x.endedAt).length, done, minutes };
  }, []);
  const latestWeight = useLiveQuery(() => db.weights.orderBy('date').last(), []);

  const gym: Gym | undefined = gyms?.find((g) => g.id === gymId) ?? gyms?.[0];
  const today = isoWeekday() as Weekday;
  const entryFor = (d: Weekday) => gym?.schedule.find((s) => s.weekday === d);
  const todayEntry = entryFor(today);
  const nextEntry = gym && !todayEntry
    ? [1, 2, 3, 4, 5, 6].map((i) => (((today - 1 + i) % 7) + 1) as Weekday).map((d) => entryFor(d)).find(Boolean)
    : undefined;

  const describe = (e?: ScheduleEntry) => {
    if (!e) return null;
    if (e.kind === 'workout') {
      const w = workouts?.find((x) => x.id === e.refId);
      return w ? { icon: <IWorkout weight="duotone" />, title: w.name, sub: `${itemsSummary(w.exercises)} · ~${fmtDuration(estimateWorkoutSec(w))}` } : null;
    }
    const p = presets?.find((x) => x.id === e.refId);
    return p ? { icon: <RunTypeIcon preset={p} weight="duotone" />, title: p.name, sub: `${runTypeLabel(p)} · ${runModeLabel(p)} · ${fmtDuration(p.totalMin * 60)}` } : null;
  };

  const start = async (e: ScheduleEntry) => {
    if (e.kind === 'workout') {
      const w = workouts?.find((x) => x.id === e.refId);
      if (w && (await startSession(w, gym?.id, profile))) nav('/session');
    } else {
      const p = presets?.find((x) => x.id === e.refId);
      if (p && (await startRun(p, gym?.id))) nav('/run/play');
    }
  };

  const freeWorkout = async () => { if (await startSession(undefined, gym?.id, profile)) nav('/session'); };
  const t = describe(todayEntry);
  const n = describe(nextEntry);

  const doneToday = week?.done.has(today);
  return (
    <div className="page">
      <header className="home-head">
        <div className="grow">
          <span className="eyebrow" style={{ textTransform: 'capitalize' }}>{new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>{greeting()}{profile ? <>, <span className="grad-text">{profile.name}</span></> : ''}</h1>
        </div>
        <Link to="/more" className="avatar" aria-label="Profilo">{profile?.name.slice(0, 1).toUpperCase() ?? <IProfile weight="fill" />}</Link>
      </header>

      {active?.session && <button className="banner" onClick={() => nav('/session')}>{!active.session.pending && <span className="live-dot" />}<span className="grow">{active.session.pending ? 'Allenamento da iniziare' : 'Allenamento in corso'} · {active.session.name}</span>{active.session.pending ? 'Continua' : 'Riprendi'} <IChevron weight="bold" /></button>}
      {active?.run && <button className="banner" onClick={() => nav('/run/play')}><span className="live-dot" /><span className="grow">Corsa in corso · {active.run.name}</span>Riprendi <IChevron weight="bold" /></button>}

      <InstallCard compact />

      {gyms && gyms.length > 0 && (
        <div className="chips">
          {gyms.map((g) => <button key={g.id} className={`chip ${g.id === gym?.id ? 'on' : ''}`} onClick={() => setGymId(g.id)}><IGym weight={g.id === gym?.id ? 'fill' : 'bold'} /> {g.name}</button>)}
          <Link className="chip" to="/gyms">Gestisci</Link>
        </div>
      )}

      {gyms?.length === 0 ? (
        <div className="card hero">
          <span className="eyebrow">Benvenuto in RepUp</span>
          <h2>Iniziamo in 3 passi</h2>
          <p className="small muted">1. Crea una <b>scheda</b> con esercizi e corse.<br />2. Aggiungi la tua <b>palestra</b> e assegna le schede ai giorni.<br />3. Ogni giorno qui trovi l'allenamento da fare.</p>
          <div className="row">
            <Link className="btn primary grow" to="/workouts">Crea scheda</Link>
            <Link className="btn grow" to="/gyms/new">Aggiungi palestra</Link>
          </div>
        </div>
      ) : t && todayEntry ? (
        <div className="card hero">
          <span className="eyebrow">Oggi · {gym?.name}</span>
          <div className="row" style={{ gap: 14 }}>
            <span className="hero-icon">{t.icon}</span>
            <div className="grow"><h2>{t.title}</h2><span className="small muted">{t.sub}</span></div>
          </div>
          {doneToday
            ? <button className="btn block lg" onClick={() => start(todayEntry)}><IDone weight="fill" className="accent-text" /> Fatto oggi · Ripeti</button>
            : <button className="btn primary block lg" onClick={() => start(todayEntry)}><IPlay weight="fill" /> Inizia allenamento</button>}
        </div>
      ) : (
        <div className="card hero rest">
          <span className="eyebrow">Oggi · {gym?.name}</span>
          <div className="row" style={{ gap: 14 }}>
            <span className="hero-icon"><IRest weight="duotone" /></span>
            <div className="grow">
              <h2>Giorno di riposo</h2>
              {n && nextEntry ? <span className="small muted">Prossimo: {WEEKDAYS[nextEntry.weekday]} · {n.title}</span>
                : !gym?.schedule.length && <Link to={`/gyms/${gym?.id}`} className="small">Pianifica i giorni di allenamento <IChevron /></Link>}
            </div>
          </div>
          <button className="btn block" onClick={freeWorkout}><IFartlek /> Allenati lo stesso</button>
        </div>
      )}

      {gym && gym.schedule.length > 0 && (
        <div className="card tight">
          <div className="week">
            {([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((d) => {
              const e = entryFor(d);
              const done = week?.done.has(d);
              return (
                <div key={d} className={`day ${d === today ? 'today' : ''}`}>
                  <span>{WEEKDAYS_SHORT[d]}</span>
                  <span className={`pill ${done ? 'done' : e ? 'planned' : ''}`}>{done ? <ICheck weight="bold" /> : e ? (e.kind === 'run' ? <IRun weight="duotone" /> : <IWorkout weight="duotone" />) : null}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="tiles">
        <div className="tile"><span className="ico lime"><IFire weight="duotone" /></span><Stat value={week?.count ?? 0} label="Questa sett." /></div>
        <div className="tile"><span className="ico violet"><ITimer weight="duotone" /></span><Stat value={week?.minutes ? fmtDuration(week.minutes * 60) : '0 min'} label="Tempo" /></div>
        <div className="tile"><span className="ico blue"><IWeight weight="duotone" /></span><Stat value={latestWeight ? fmtNum(latestWeight.kg) : '–'} label="Peso kg" /></div>
      </div>

      <div className="section-title"><h2>Scorciatoie</h2></div>
      <div className="quick">
        <button onClick={freeWorkout}><span className="ico lime"><IFartlek weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Libero</b><span className="xsmall muted">Esercizi al volo</span></span></button>
        <Link to="/run"><span className="ico orange"><IRun weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Corsa</b><span className="xsmall muted">Fartlek e continua</span></span></Link>
        <Link to="/journal"><span className="ico violet"><INote weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Diario</b><span className="xsmall muted">Note e peso</span></span></Link>
        <Link to="/exercises"><span className="ico blue"><ILibrary weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Esercizi</b><span className="xsmall muted">Oltre 1000</span></span></Link>
      </div>
    </div>
  );
}
