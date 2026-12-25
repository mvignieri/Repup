import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Stat } from '../components/ui';
import { db } from '../db/db';
import type { PlanEntry, Weekday } from '../db/types';
import { useProfile } from '../hooks';
import { fmtDuration, fmtNum, isoOf, isoWeekday, todayISO } from '../lib/format';
import { WEEKDAYS, WEEKDAYS_SHORT } from '../lib/i18n';
import { describeEntry, entriesFor, nextPlannedDay } from '../lib/plan';
import { sessionSport, startOfWeek, toEntries, weekStats } from '../lib/load';
import { startFree, startPlanEntry } from '../lib/start';
import { ICheck, IChevron, IDone, IFire, ILibrary, ILoad, ILog, IPlan, IPlay, IProfile, IRest, IRun, ITimer, IWorkout, PlaceIcon, SPORT_TONE, SportIcon } from '../components/icons';
import { InstallCard } from '../components/InstallCard';

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? 'Buonanotte' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
}

export default function Home() {
  const nav = useNavigate();
  const profile = useProfile();
  const workouts = useLiveQuery(() => db.workouts.toArray(), []);
  const presets = useLiveQuery(() => db.runPresets.toArray(), []);
  const places = useLiveQuery(() => db.gyms.toArray(), []);
  const active = useLiveQuery(async () => ({
    session: (await db.sessions.orderBy('startedAt').reverse().limit(5).toArray()).find((s) => !s.endedAt),
    run: (await db.runs.orderBy('startedAt').reverse().limit(5).toArray()).find((r) => !r.endedAt && !r.sessionId),
  }), []);
  const weekData = useLiveQuery(async () => {
    const from = startOfWeek();
    return { sessions: await db.sessions.where('startedAt').aboveOrEqual(from).toArray(), runs: await db.runs.where('startedAt').aboveOrEqual(from).toArray() };
  }, []);

  const entries = useMemo(() => (weekData ? toEntries(weekData.sessions, weekData.runs) : []), [weekData]);
  const week = weekStats(entries, startOfWeek());
  const todayDone = (weekData?.sessions ?? []).filter((s) => s.endedAt && !s.pending && isoOf(s.startedAt) === todayISO());

  const plan = profile?.plan ?? [];
  const today = isoWeekday() as Weekday;
  const todayList = entriesFor(plan, today);
  const nextDay = todayList.length ? undefined : nextPlannedDay(plan, today);

  /** Una voce di oggi è fatta se c'è un allenamento concluso oggi con la stessa scheda o lo stesso sport. */
  const isDone = (e: PlanEntry) => todayDone.some((s) =>
    e.kind === 'workout' ? s.workoutId === e.refId
      : e.kind === 'run' ? s.exercises.some((x) => x.run?.presetId === e.refId)
        : sessionSport(s) === e.sport);

  const start = async (e: PlanEntry) => {
    const r = await startPlanEntry(e, profile);
    if (r) nav('/session');
    else if (r === false) nav('/plan');
  };
  const logEntry = (e: PlanEntry) => {
    const info = describeEntry(e, workouts, presets);
    const p = new URLSearchParams({ sport: info.sport });
    if (e.placeId) p.set('place', e.placeId);
    if (e.plannedMin) p.set('min', String(e.plannedMin));
    nav(`/log?${p}`);
  };
  const free = async () => { if (await startFree(profile)) nav('/session'); };

  return (
    <div className="page">
      <header className="home-head">
        <div className="grow">
          <span className="eyebrow" style={{ textTransform: 'capitalize' }}>{new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>{greeting()}{profile ? <>, <span className="grad-text">{profile.name}</span></> : ''}</h1>
        </div>
        <Link to="/profile" className="avatar" aria-label="Profilo">{profile?.name.slice(0, 1).toUpperCase() ?? <IProfile weight="fill" />}</Link>
      </header>

      <InstallCard compact />

      {active?.session && <button className="banner" onClick={() => nav('/session')}>{!active.session.pending && <span className="live-dot" />}<span className="grow">{active.session.pending ? 'Allenamento da iniziare' : 'Allenamento in corso'} · {active.session.name}</span>{active.session.pending ? 'Continua' : 'Riprendi'} <IChevron weight="bold" /></button>}
      {active?.run && <button className="banner" onClick={() => nav('/run/play')}><span className="live-dot" /><span className="grow">Corsa in corso · {active.run.name}</span>Riprendi <IChevron weight="bold" /></button>}

      {todayList.length > 0 ? (
        <div className="card hero">
          <span className="eyebrow">In programma oggi</span>
          {todayList.map((e) => {
            const info = describeEntry(e, workouts, presets);
            const place = places?.find((p) => p.id === e.placeId);
            const done = isDone(e);
            return (
              <div key={e.id} className={`today-item ${done ? 'done' : ''}`}>
                <div className="row" style={{ gap: 14 }}>
                  <span className={`hero-icon ${SPORT_TONE[info.sport]}`}><SportIcon sport={info.sport} weight="duotone" /></span>
                  <div className="grow">
                    <h2>{info.title}</h2>
                    <span className="small muted">
                      {[e.time, e.plannedMin ? `${e.plannedMin} min` : null].filter(Boolean).join(' · ')}
                      {place && <> {e.time || e.plannedMin ? '·' : ''} <PlaceIcon kind={place.kind} /> {place.name}</>}
                    </span>
                  </div>
                  {done && <span className="done-badge"><ICheck weight="bold" /> Fatto</span>}
                </div>
                {!done && (
                  <div className="row">
                    <button className="btn primary grow" onClick={() => start(e)}><IPlay weight="fill" /> Inizia</button>
                    <button className="btn" onClick={() => logEntry(e)}><ILog /> Registra</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : plan.length === 0 && !workouts?.length ? (
        <div className="card hero">
          <span className="eyebrow">Benvenuto in RepUp</span>
          <h2>Organizza la tua settimana</h2>
          <p className="small muted">1. Crea una <b>scheda</b> per la palestra o scegli i tuoi <b>sport</b>.<br />2. Nel <b>Piano</b> assegna a ogni giorno le sessioni, anche più di una.<br />3. Ogni giorno qui trovi cosa fare; con <b>＋</b> registri qualsiasi allenamento.</p>
          <Link className="btn primary block" to="/plan"><IPlan /> Pianifica la settimana</Link>
        </div>
      ) : (
        <div className="card hero rest">
          <span className="eyebrow">Oggi</span>
          <div className="row" style={{ gap: 14 }}>
            <span className="hero-icon"><IRest weight="duotone" /></span>
            <div className="grow">
              <h2>{todayDone.length ? 'Allenamento fatto' : 'Giorno di riposo'}</h2>
              {nextDay
                ? <span className="small muted">Prossimo: {WEEKDAYS[nextDay]} · {entriesFor(plan, nextDay).map((e) => describeEntry(e, workouts, presets).title).join(', ')}</span>
                : <Link to="/plan" className="small">Pianifica la settimana <IChevron /></Link>}
            </div>
          </div>
          <div className="row">
            <button className="btn grow" onClick={free}><IWorkout /> Allenati lo stesso</button>
            <button className="btn" onClick={() => nav('/log')}><ILog /> Registra</button>
          </div>
        </div>
      )}

      {todayDone.length > 0 && todayList.length === 0 && (
        <div className="list">
          {todayDone.map((s) => (
            <Link key={s.id} className="list-item" to={`/history/${s.id}`}>
              <span className={`ico sm ${SPORT_TONE[sessionSport(s)]}`}><SportIcon sport={sessionSport(s)} weight="duotone" /></span>
              <span className="grow"><b>{s.name}</b></span>
              <IDone weight="fill" className="accent-text" />
            </Link>
          ))}
        </div>
      )}

      <div className="card tight">
        <div className="week">
          {([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((d) => {
            const first = entriesFor(plan, d)[0];
            const done = week.days.has(d);
            const sport = first ? describeEntry(first, workouts, presets).sport : undefined;
            return (
              <div key={d} className={`day ${d === today ? 'today' : ''}`}>
                <span>{WEEKDAYS_SHORT[d]}</span>
                <span className={`pill ${done ? 'done' : first ? 'planned' : ''}`}>{done ? <ICheck weight="bold" /> : sport ? <SportIcon sport={sport} weight="duotone" /> : null}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="tiles">
        <div className="tile"><span className="ico lime"><IFire weight="duotone" /></span><Stat value={week.count} label="Allenamenti" /></div>
        <div className="tile"><span className="ico violet"><ITimer weight="duotone" /></span><Stat value={week.minutes ? fmtDuration(week.minutes * 60) : '0 min'} label="Tempo" /></div>
        <Link to="/progress" className="tile"><span className="ico orange"><ILoad weight="duotone" /></span><Stat value={week.load ? fmtNum(week.load, 0) : '–'} label="Carico" /></Link>
      </div>

      <div className="section-title"><h2>Scorciatoie</h2></div>
      <div className="quick">
        <Link to="/log"><span className="ico violet"><ILog weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Registra</b><span className="xsmall muted">Un allenamento già fatto</span></span></Link>
        <button onClick={free}><span className="ico lime"><IWorkout weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Palestra</b><span className="xsmall muted">Esercizi al volo</span></span></button>
        <Link to="/plan?tab=intervals"><span className="ico orange"><IRun weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Intervalli</b><span className="xsmall muted">Fartlek e continuo</span></span></Link>
        <Link to="/exercises"><span className="ico blue"><ILibrary weight="duotone" /></span><span className="col" style={{ gap: 0 }}><b>Esercizi</b><span className="xsmall muted">Oltre 1000</span></span></Link>
      </div>
    </div>
  );
}
