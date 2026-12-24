import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { confirmAction, Stat, TopBar } from '../components/ui';
import { db } from '../db/db';
import { useExercises, useProfile } from '../hooks';
import { exerciseName } from '../lib/exercises';
import { fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { doneSets, sessionVolume } from '../lib/progression';
import { INote, IPlay, ITransition, RunTypeIcon } from '../components/icons';
import { startSession } from '../lib/session';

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

  const remove = async () => {
    if (!confirmAction('Eliminare questo allenamento dallo storico?')) return;
    await db.sessions.delete(s.id);
    nav(-1);
  };

  return (
    <div className="page">
      <TopBar title={s.name} back />
      <p className="small muted">{fmtDate(s.startedAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}{gym ? ` · ${gym.name}` : ''}</p>
      <div className="card">
        <div className="grid3">
          <Stat value={fmtDuration(((s.endedAt ?? s.startedAt) - s.startedAt) / 1000)} label="Durata" />
          <Stat value={doneSets(s)} label="Serie" />
          <Stat value={`${fmtNum(sessionVolume(s), 0)} kg`} label="Volume" />
        </div>
      </div>
      {trans.length > 0 && (
        <p className="small muted"><ITransition /> {trans.length} cambi esercizio · in media {fmtDuration(trans.reduce((a, t) => a + t.sec, 0) / trans.length)}</p>
      )}
      {s.note && <div className="card tight"><p style={{ whiteSpace: 'pre-wrap' }}><INote /> {s.note}</p></div>}
      {s.exercises.map((ex) => {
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
