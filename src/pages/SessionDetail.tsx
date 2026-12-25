import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { confirmAction, Stat, TopBar } from '../components/ui';
import { db } from '../db/db';
import { useExercises, useProfile } from '../hooks';
import { exerciseName } from '../lib/exercises';
import { fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { doneSets, sessionVolume } from '../lib/progression';
import { ILog, INote, IPlay, ITransition, IWod, PlaceIcon, RunTypeIcon, SPORT_TONE, SportIcon } from '../components/icons';
import { startSession } from '../lib/session';
import { RpePicker } from '../components/ActivityFields';
import { wodItemText } from '../components/WodEditor';
import { wodResultText } from '../components/SessionBlocks';
import { sessionLoad, sessionSport } from '../lib/load';
import { blockKind, wodSummary } from '../lib/runblock';
import { activityTitle, derivedValues, fieldsSummary, sportLabel } from '../lib/sports';

export default function SessionDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const profile = useProfile();
  const { byId } = useExercises();
  const s = useLiveQuery(() => db.sessions.get(id!), [id]);
  const gym = useLiveQuery(() => (s?.gymId ? db.gyms.get(s.gymId) : undefined), [s?.gymId]);
  const workout = useLiveQuery(() => (s?.workoutId ? db.workouts.get(s.workoutId) : undefined), [s?.workoutId]);
  const runs = useLiveQuery(async () => (s ? db.runs.where('startedAt').aboveOrEqual(s.startedAt).filter((r) => r.sessionId === s.id).toArray() : []), [s?.id]);
  if (!s) return null;
  const trans = s.transitions ?? [];
  const hasSets = s.exercises.some((e) => blockKind(e) === 'strength');
  const load = sessionLoad(s);
  const sport = sessionSport(s);

  const remove = async () => {
    if (!confirmAction('Eliminare questo allenamento dallo storico?')) return;
    await db.sessions.delete(s.id);
    nav(-1);
  };

  return (
    <div className="page">
      <TopBar title={s.name} back />
      <div className="row" style={{ gap: 10 }}>
        <span className={`ico sm ${SPORT_TONE[sport]}`}><SportIcon sport={sport} weight="duotone" /></span>
        <p className="small muted grow">
          {sportLabel(sport)} · {fmtDate(s.startedAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          {gym && <> · <PlaceIcon kind={gym.kind} /> {gym.name}</>}
          {s.logged && <> · <ILog /> registrato</>}
        </p>
      </div>
      <div className="card">
        <div className="grid3">
          <Stat value={fmtDuration(((s.endedAt ?? s.startedAt) - s.startedAt) / 1000)} label="Durata" />
          {hasSets ? <Stat value={doneSets(s)} label="Serie" /> : <Stat value={s.rpe ? `${s.rpe}/10` : '–'} label="Fatica" />}
          {load != null ? <Stat value={fmtNum(load, 0)} label="Carico" /> : <Stat value={hasSets ? `${fmtNum(sessionVolume(s), 0)} kg` : '–'} label={hasSets ? 'Volume' : 'Carico'} />}
        </div>
        <RpePicker value={s.rpe} onChange={(rpe) => db.sessions.update(s.id, { rpe, updatedAt: Date.now() })} />
      </div>
      {trans.length > 0 && (
        <p className="small muted"><ITransition /> {trans.length} cambi esercizio · in media {fmtDuration(trans.reduce((a, t) => a + t.sec, 0) / trans.length)}</p>
      )}
      {s.note && <div className="card tight"><p style={{ whiteSpace: 'pre-wrap' }}><INote /> {s.note}</p></div>}
      {s.exercises.map((ex) => {
        if (ex.activity) {
          const a = ex.activity;
          const sum = fieldsSummary(a.sport, a.fields);
          const der = derivedValues(a.sport, a.fields, a.durationSec);
          return (
            <div key={ex.uid} className="card tight">
              <div className="row"><span className={`ico sm ${SPORT_TONE[a.sport]}`}><SportIcon sport={a.sport} weight="duotone" /></span><b className="grow">{activityTitle(a.sport, a.fields)}</b>{a.durationSec ? <span className="small muted">{fmtDuration(a.durationSec)}</span> : null}</div>
              {sum && <span className="small">{sum}</span>}
              {der.length > 0 && <span className="small muted">{der.map((d) => `${d.label}: ${d.value}`).join(' · ')}</span>}
              {!a.done && <span className="small faint">Non segnato come fatto</span>}
            </div>
          );
        }
        if (ex.wod) {
          return (
            <div key={ex.uid} className="card tight">
              <div className="row"><span className="ico sm lime"><IWod weight="duotone" /></span><b className="grow">{ex.wod.name?.trim() || 'WOD'}</b><span className="tag">{wodSummary(ex.wod)}</span></div>
              <span className="small muted">{ex.wod.items.map((it) => wodItemText(it, byId)).join(' · ')}</span>
              <span className="small accent-text">{ex.wod.done ? wodResultText(ex.wod) : 'Non completato'}</span>
            </div>
          );
        }
        if (ex.run) {
          const r = runs?.filter((x) => x.blockUid === ex.uid).at(-1);
          return (
            <div key={ex.uid} className={`card tight run-card ${ex.run.preset.type === 'steady' ? 'steady' : 'fartlek'}`}>
              <div className="row"><span className="run-badge"><RunTypeIcon preset={ex.run.preset} weight="duotone" /></span><b className="grow">{ex.run.preset.name}</b></div>
              <span className="small muted">{r?.endedAt ? `${r.completed ? 'Completata' : 'Interrotta'} · ${fmtDuration(r.elapsedSec ?? 0)}` : 'Non svolta'}</span>
            </div>
          );
        }
        const e = byId.get(ex.exerciseId);
        const sets = ex.sets.filter((x) => x.done);
        return (
          <Link key={ex.uid} to={`/exercises/${ex.exerciseId}`} className="card tight" style={{ color: 'inherit' }}>
            <div className="row">
              <ExerciseThumb ex={e} size={40} />
              <b className="grow">{exerciseName(e)}</b>
            </div>
            {sets.length === 0 && <span className="small faint">Nessuna serie completata</span>}
            {sets.map((x, i) => (
              <div key={i} className="row between small tnum">
                <span className="faint">{x.warmup ? 'Riscaldamento' : `Serie ${i + 1}`}</span>
                <span>
                  {ex.tracking === 'duration' ? fmtDuration(x.durationSec ?? 0) : `${x.reps ?? 0} reps`}
                  {ex.tracking === 'weight_reps' && x.weight != null ? ` × ${fmtNum(x.weight)} kg` : ''}
                </span>
              </div>
            ))}
          </Link>
        );
      })}
      {workout && <button className="btn primary block" onClick={async () => { if (await startSession(workout, s.gymId, profile)) nav('/session'); }}><IPlay weight="fill" /> Ripeti questa scheda</button>}
      <button className="btn danger block" onClick={remove}>Elimina dallo storico</button>
    </div>
  );
}
