import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ExercisePicker } from '../components/ExercisePicker';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { RunPicker } from '../components/RunPicker';
import { SportGrid } from '../components/ActivityFields';
import { WodEditor } from '../components/WodEditor';
import { confirmAction, DurationInput, NumInput, RestPicker, Sheet, TopBar, UnitInput, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { CustomExercise, PlannedSet, RunPreset, RunType, SportId, Tracking, Workout, WorkoutExercise } from '../db/types';
import { useExercises, useLocalStorage, useProfile } from '../hooks';
import { exerciseName } from '../lib/exercises';
import { fmtDuration } from '../lib/format';
import { TRACKING } from '../lib/i18n';
import { estimateWorkoutSec, startSession } from '../lib/session';
import { sportDef } from '../lib/sports';
import { shareLink, shareOrCopy } from '../lib/share';
import { itemsSummary, makeActivityItem, makeRunItem, makeWodItem, runModeLabel, runTypeLabel, wodSummary } from '../lib/runblock';
import { IClose, IDown, IMinus, IPlay, IRun, IShare, IUp, IWod, IWorkout, RunTypeIcon, SPORT_TONE, SportIcon } from '../components/icons';
import { newPreset } from './RunEdit';

export function defaultSets(tracking: Tracking): PlannedSet[] {
  const one: PlannedSet = tracking === 'duration' ? { durationSec: 30 } : tracking === 'reps' ? { reps: 12 } : { reps: 10, weight: undefined };
  return [{ ...one }, { ...one }, { ...one }];
}

export default function WorkoutEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const profile = useProfile();
  const { byId } = useExercises();
  const [gymId] = useLocalStorage<string | null>('currentGym', null);
  const gym = useLiveQuery(() => (gymId ? db.gyms.get(gymId) : undefined), [gymId]);
  const stored = useLiveQuery(() => db.workouts.get(id!), [id]);
  const [w, setW] = useState<Workout | null>(null);
  const [picker, setPicker] = useState(false);
  const [runPicker, setRunPicker] = useState(false);
  const [sportPicker, setSportPicker] = useState(false);
  const [allSports, setAllSports] = useState(false);
  // preset aggiornati, per mostrare i valori correnti dei blocchi di corsa
  const presets = useLiveQuery(async () => new Map((await db.runPresets.toArray()).map((p) => [p.id, p] as const)), []);
  const dirty = useRef(false);

  useEffect(() => { if (stored && !w) setW(stored); }, [stored, w]);

  // salvataggio automatico (debounce)
  useEffect(() => {
    if (!w || !dirty.current) return;
    const t = setTimeout(() => { void db.workouts.put({ ...w, updatedAt: now() }); dirty.current = false; }, 400);
    return () => clearTimeout(t);
  }, [w]);

  if (stored === undefined && !w) return null;
  if (!w) return <div className="page"><TopBar title="Scheda non trovata" back /></div>;

  const update = (next: Workout) => { dirty.current = true; setW(next); };
  const updateEx = (uidEx: string, patch: Partial<WorkoutExercise>) =>
    update({ ...w, exercises: w.exercises.map((e) => (e.uid === uidEx ? { ...e, ...patch } : e)) });
  const updateSet = (ex: WorkoutExercise, i: number, patch: Partial<PlannedSet>) =>
    updateEx(ex.uid, { sets: ex.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: number) => {
    const arr = [...w.exercises];
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    update({ ...w, exercises: arr });
  };

  const addExercises = (ids: string[]) => {
    const rest = profile?.defaultRestSec ?? 90;
    const added: WorkoutExercise[] = ids.map((exId) => {
      const tracking = byId.get(exId)?.tracking ?? 'weight_reps';
      return { uid: uid(), exerciseId: exId, tracking, restSec: rest, sets: defaultSets(tracking) };
    });
    update({ ...w, exercises: [...w.exercises, ...added] });
    setPicker(false);
  };

  const addRun = (p: RunPreset) => {
    update({ ...w, exercises: [...w.exercises, makeRunItem(p)] });
    setRunPicker(false);
  };

  const addActivity = (sport: SportId) => {
    update({ ...w, exercises: [...w.exercises, makeActivityItem(sport, 60)] });
    setSportPicker(false);
  };
  const addWod = () => update({ ...w, exercises: [...w.exercises, makeWodItem('amrap')] });

  /** Pulsanti comuni ai blocchi: sposta su/giù e rimuovi. */
  const tools = (i: number, uidEx: string) => (
    <>
      <button className="icon-btn sm" aria-label="Su" disabled={i === 0} onClick={() => move(i, -1)}><IUp /></button>
      <button className="icon-btn sm" aria-label="Giù" disabled={i === w.exercises.length - 1} onClick={() => move(i, 1)}><IDown /></button>
      <button className="icon-btn sm" aria-label="Rimuovi" onClick={() => update({ ...w, exercises: w.exercises.filter((x) => x.uid !== uidEx) })}><IClose /></button>
    </>
  );

  /** Crea un nuovo preset di corsa, lo aggiunge alla scheda e apre l'editor (al ritorno si torna qui). */
  const createRun = async (type: RunType) => {
    const p = newPreset(type);
    await db.runPresets.add(p);
    const next = { ...w, exercises: [...w.exercises, makeRunItem(p)], updatedAt: now() };
    await db.workouts.put(next);
    dirty.current = false;
    setW(next);
    setRunPicker(false);
    nav(`/run/${p.id}?back=1`);
  };

  const share = async () => {
    await db.workouts.put({ ...w, updatedAt: now() });
    const customIds = new Set([...w.exercises.map((e) => e.exerciseId), ...w.exercises.flatMap((e) => e.wod?.items.map((i) => i.exerciseId ?? '') ?? [])].filter((x) => x.startsWith('custom-')));
    const customExercises = (await db.customExercises.bulkGet([...customIds])).filter(Boolean) as CustomExercise[];
    const runPresets = w.exercises.flatMap((e) => (e.run ? [presets?.get(e.run.presetId) ?? e.run.preset] : []));
    const url = await shareLink({ v: 1, type: 'workout', from: profile?.name, workout: w, customExercises, runPresets });
    const res = await shareOrCopy(`Scheda "${w.name}"`, url);
    if (res === 'copied') toast('Link copiato negli appunti');
  };

  const duplicate = async () => {
    const t = now();
    const copy = { ...w, id: uid(), name: `${w.name} (copia)`, createdAt: t, updatedAt: t, sharedFrom: undefined };
    await db.workouts.add(copy);
    setW(null);
    nav(`/workouts/${copy.id}`, { replace: true });
  };

  const remove = async () => {
    if (!confirmAction(`Eliminare la scheda "${w.name}"?`)) return;
    await db.workouts.delete(w.id);
    const me = await db.profile.get('me');
    if (me?.plan?.some((e) => e.refId === w.id)) await db.profile.update('me', { plan: me.plan.filter((e) => e.refId !== w.id), updatedAt: now() });
    nav('/plan?tab=workouts', { replace: true });
  };

  const start = async () => {
    await db.workouts.put({ ...w, updatedAt: now() });
    if (await startSession(w, gymId ?? undefined, profile)) nav('/session');
  };

  return (
    <div className="page">
      <TopBar title="Scheda" back="/plan?tab=workouts" right={<button className="icon-btn" aria-label="Condividi" onClick={share}><IShare /></button>} />
      <div className="card">
        <label className="field">Nome
          <input className="input" value={w.name} autoFocus={params.has('new')} onFocus={(e) => params.has('new') && e.currentTarget.select()} onChange={(e) => update({ ...w, name: e.target.value })} />
        </label>
        <label className="field">Note (facoltative)
          <input className="input" value={w.description ?? ''} placeholder="Es. Push day – petto, spalle, tricipiti" onChange={(e) => update({ ...w, description: e.target.value || undefined })} />
        </label>
        <p className="small muted">{itemsSummary(w.exercises)} · durata stimata ~{fmtDuration(estimateWorkoutSec(w))} · salvataggio automatico</p>
      </div>

      {w.exercises.map((ex, i) => {
        if (ex.activity) {
          const a = ex.activity;
          return (
            <div key={ex.uid} className="card block-card">
              <div className="row">
                <span className={`ico sm ${SPORT_TONE[a.sport]}`}><SportIcon sport={a.sport} weight="duotone" /></span>
                <div className="grow"><div style={{ fontWeight: 700 }}>{sportDef(a.sport).label}</div><div className="xsmall muted">Sessione di sport · campi a fine allenamento</div></div>
                {tools(i, ex.uid)}
              </div>
              <label className="field">Durata prevista<UnitInput unit="min" value={a.plannedMin} onChange={(plannedMin) => updateEx(ex.uid, { activity: { ...a, plannedMin } })} /></label>
              <input className="input" placeholder="Nota (es. tecnica di tiro, ripetute in salita)" value={ex.note ?? ''} onChange={(ev) => updateEx(ex.uid, { note: ev.target.value || undefined })} />
            </div>
          );
        }
        if (ex.wod) {
          return (
            <div key={ex.uid} className="card block-card wod">
              <div className="row">
                <span className="ico sm lime"><IWod weight="duotone" /></span>
                <div className="grow"><div style={{ fontWeight: 700 }}>WOD · {wodSummary(ex.wod)}</div><div className="xsmall muted">{ex.wod.items.length} movimenti</div></div>
                {tools(i, ex.uid)}
              </div>
              <WodEditor wod={ex.wod} byId={byId} onChange={(wod) => updateEx(ex.uid, { wod })} />
            </div>
          );
        }
        if (ex.run) {
          const p = presets?.get(ex.run.presetId) ?? ex.run.preset;
          return (
            <div key={ex.uid} className={`card run-card ${p.type === 'steady' ? 'steady' : 'fartlek'}`}>
              <div className="row">
                <span className="run-badge lg"><RunTypeIcon preset={p} weight="duotone" /></span>
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>{p.name}</div>
                  <div className="xsmall muted">{runTypeLabel(p)} · {runModeLabel(p)} · {fmtDuration(p.totalMin * 60)}</div>
                </div>
                <button className="icon-btn sm" aria-label="Su" disabled={i === 0} onClick={() => move(i, -1)}><IUp /></button>
                <button className="icon-btn sm" aria-label="Giù" disabled={i === w.exercises.length - 1} onClick={() => move(i, 1)}><IDown /></button>
                <button className="icon-btn sm" aria-label="Rimuovi" onClick={() => update({ ...w, exercises: w.exercises.filter((x) => x.uid !== ex.uid) })}><IClose /></button>
              </div>
              <Link className="btn sm" to={`/run/${p.id}?back=1`}>Modifica {p.type === 'steady' ? 'corsa' : 'fartlek'}</Link>
            </div>
          );
        }
        const e = byId.get(ex.exerciseId);
        const two = ex.tracking !== 'weight_reps';
        return (
          <div key={ex.uid} className="card">
            <div className="row">
              <Link to={`/exercises/${ex.exerciseId}`}><ExerciseThumb ex={e} size={44} /></Link>
              <div className="grow">
                <div style={{ fontWeight: 650 }}>{exerciseName(e)}</div>
                <select className="xsmall" style={{ background: 'none', border: 0, color: 'var(--text-2)', padding: 0 }} value={ex.tracking}
                  onChange={(ev) => { const t = ev.target.value as Tracking; updateEx(ex.uid, { tracking: t, sets: Array.from({ length: Math.max(1, ex.sets.length) }, (_, k) => ({ ...defaultSets(t)[0], warmup: ex.sets[k]?.warmup })) }); }}>
                  {Object.entries(TRACKING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <button className="icon-btn sm" aria-label="Su" disabled={i === 0} onClick={() => move(i, -1)}><IUp /></button>
              <button className="icon-btn sm" aria-label="Giù" disabled={i === w.exercises.length - 1} onClick={() => move(i, 1)}><IDown /></button>
              <button className="icon-btn sm" aria-label="Rimuovi" onClick={() => update({ ...w, exercises: w.exercises.filter((x) => x.uid !== ex.uid) })}><IClose /></button>
            </div>

            <div className={`set-head ${two ? 'two' : ''}`}>
              <span>Serie</span>
              {ex.tracking === 'duration' ? <span>Durata</span> : <span>Ripetizioni</span>}
              {ex.tracking === 'weight_reps' && <span>Peso kg</span>}
              <span />
            </div>
            {ex.sets.map((s, j) => (
              <div key={j} className={`set-row ${two ? 'two' : ''}`}>
                <button className={`idx ${s.warmup ? 'warm' : ''}`} style={{ border: 0, cursor: 'pointer' }} title="Tocca per segnare come riscaldamento" onClick={() => updateSet(ex, j, { warmup: !s.warmup })}>
                  {s.warmup ? 'R' : ex.sets.slice(0, j + 1).filter((x) => !x.warmup).length}
                </button>
                {ex.tracking === 'duration'
                  ? <DurationInput compact seconds={s.durationSec} onChange={(v) => updateSet(ex, j, { durationSec: v })} />
                  : <NumInput value={s.reps} placeholder="reps" onChange={(v) => updateSet(ex, j, { reps: v })} />}
                {ex.tracking === 'weight_reps' && <NumInput value={s.weight} step={0.5} placeholder="kg" onChange={(v) => updateSet(ex, j, { weight: v })} />}
                <button className="icon-btn sm" style={{ justifySelf: 'center' }} aria-label="Elimina serie" disabled={ex.sets.length <= 1}
                  onClick={() => updateEx(ex.uid, { sets: ex.sets.filter((_, k) => k !== j) })}><IMinus /></button>
              </div>
            ))}
            <p className="hint">Tocca il numero di una serie per segnarla come riscaldamento (R): non conta nei record.</p>
            <div className="row">
              <button className="btn sm" onClick={() => updateEx(ex.uid, { sets: [...ex.sets, { ...ex.sets[ex.sets.length - 1], warmup: false }] })}>+ Serie</button>
              {ex.sets.length > 1 && <button className="btn sm ghost" onClick={() => updateEx(ex.uid, { sets: ex.sets.map((s) => ({ ...ex.sets[ex.sets.length - 1], warmup: s.warmup })) })}>Copia l'ultima su tutte</button>}
            </div>
            <RestPicker seconds={ex.restSec} onChange={(v) => updateEx(ex.uid, { restSec: v })} />
            <input className="input" placeholder="Nota (es. sedile al 4, presa larga)" value={ex.note ?? ''} onChange={(ev) => updateEx(ex.uid, { note: ev.target.value || undefined })} />
          </div>
        );
      })}

      <span className="section-label">Aggiungi un blocco</span>
      <div className="grid2">
        <button className="btn lg" onClick={() => setPicker(true)}><IWorkout /> Esercizi</button>
        <button className="btn lg" onClick={() => setRunPicker(true)}><IRun /> Intervalli</button>
        <button className="btn lg" onClick={addWod}><IWod /> WOD / circuito</button>
        <button className="btn lg" onClick={() => setSportPicker(true)}><SportIcon sport="football" /> Sport</button>
      </div>
      {!!w.exercises.length && <button className="btn primary block lg" onClick={start}><IPlay weight="fill" /> Inizia allenamento</button>}
      <div className="row">
        <button className="btn grow" onClick={duplicate}>Duplica</button>
        <button className="btn danger grow" onClick={remove}>Elimina</button>
      </div>

      {picker && <ExercisePicker onClose={() => setPicker(false)} onPick={addExercises} available={gym?.equipment} />}
      {sportPicker && (
        <Sheet title="Aggiungi sport" onClose={() => setSportPicker(false)}>
          <p className="small muted">Una sessione di sport nella scheda: in allenamento avrà il suo cronometro e i campi dello sport (minuti giocati, distanza…).</p>
          <SportGrid onPick={addActivity} includeGym={false} showAll={allSports} onShowAll={() => setAllSports(true)} />
        </Sheet>
      )}
      {runPicker && <RunPicker onClose={() => setRunPicker(false)} onPick={addRun} onCreate={createRun} />}
    </div>
  );
}
