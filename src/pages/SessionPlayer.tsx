import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExercisePicker } from '../components/ExercisePicker';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { Confetti } from '../components/Confetti';
import { RestTimer } from '../components/RestTimer';
import { SessionRunCard } from '../components/SessionRunCard';
import { activityElapsed, SessionActivityCard, SessionWodCard } from '../components/SessionBlocks';
import { PlaceSelect, RpePicker, SportGrid } from '../components/ActivityFields';
import { sessionLoad } from '../lib/load';
import { TransitionBar } from '../components/TransitionBar';
import { confirmAction, DurationInput, Empty, NumInput, Sheet, Stat, TopBar } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { Exercise, RestState, RunSession, Session, SessionExercise, SetLog, SportId } from '../db/types';
import { useExercises, useNow, useProfile } from '../hooks';
import { unlockAudio } from '../lib/audio';
import { feedback } from '../lib/feedback';
import { exerciseName } from '../lib/exercises';
import { fmtClock, fmtDuration, fmtKg, fmtNum } from '../lib/format';
import { doneSets, e1rm, exerciseHistory, lastPerformance, recordsOf, sessionVolume } from '../lib/progression';
import { activeSession, startRun } from '../lib/session';
import { generateFartlek } from '../lib/fartlek';
import { blockDone, blockKind, blockTitle, makeActivityItem, progressOf, resolvePreset } from '../lib/runblock';
import { useWakeLock } from '../lib/wakelock';
import { ICheck, IClose, IConfetti, IIncrease, IMinus, INote, IPlay, IPlus, IRest, IRun, ITransition, ITrophy } from '../components/icons';
import { defaultSets } from './WorkoutEdit';

function describeSet(ex: Exercise | undefined, s: SetLog | undefined, tracking: SessionExercise['tracking']) {
  if (!s) return exerciseName(ex);
  const what = tracking === 'duration' ? fmtDuration(s.durationSec ?? 0) : `${s.reps ?? '?'} ripetizioni`;
  const kg = tracking === 'weight_reps' && s.weight ? ` con ${fmtNum(s.weight)} kg` : '';
  return `${exerciseName(ex)}, ${what}${kg}`;
}

function summarizeSets(ex: SessionExercise): string {
  const sets = ex.sets.filter((s) => s.done && !s.warmup);
  if (!sets.length) return '';
  return sets.map((s) => (ex.tracking === 'duration' ? fmtDuration(s.durationSec ?? 0) : `${s.reps ?? 0}${ex.tracking === 'weight_reps' && s.weight != null ? `×${fmtNum(s.weight)}` : ''}`)).join(' · ');
}

interface Pr { exerciseId: string; text: string }

export default function SessionPlayer() {
  const nav = useNavigate();
  const profile = useProfile();
  const { byId } = useExercises();
  const [s, setS] = useState<Session | null | undefined>(undefined);
  const [last, setLast] = useState<Record<string, SessionExercise | undefined>>({});
  const [picker, setPicker] = useState(false);
  const [sportPicker, setSportPicker] = useState(false);
  const [allSports, setAllSports] = useState(false);
  const [summary, setSummary] = useState<{ prs: Pr[] } | null>(null);
  const [pop, setPop] = useState<string>(); // ultima spunta, per animare solo quella
  const tick = useNow(1000, !!s && !s.pending && !summary);
  useWakeLock(!!s && !s.endedAt);

  useEffect(() => {
    void activeSession().then((x) => {
      setS(x ?? null);
      if (x?.pending && !x.exercises.length) setPicker(true); // allenamento libero appena creato: si parte dagli esercizi
    });
  }, []);

  // corse avviate da questo allenamento (blocchi di corsa), per blocco
  const sessionId = s?.id;
  const startedAt = s?.startedAt ?? 0;
  const runs = useLiveQuery(async () => {
    if (!sessionId) return new Map<string, RunSession>();
    const list = await db.runs.where('startedAt').aboveOrEqual(startedAt).filter((r) => r.sessionId === sessionId).sortBy('startedAt');
    return new Map(list.map((r) => [r.blockUid ?? '', r] as const)); // l'ultima vince
  }, [sessionId, startedAt]);

  // ultima esecuzione di ogni esercizio, per i suggerimenti
  useEffect(() => {
    if (!s) return;
    const missing = s.exercises.map((e) => e.exerciseId).filter((id) => !(id in last));
    if (!missing.length) return;
    void Promise.all(missing.map(async (id) => [id, await lastPerformance(id, s.id)] as const)).then((pairs) =>
      setLast((l) => ({ ...l, ...Object.fromEntries(pairs) })));
  }, [s, last]);

  const save = useCallback((next: Session) => {
    const v = { ...next, updatedAt: now() };
    setS(v);
    void db.sessions.put(v);
  }, []);

  const setRest = useCallback((rest: RestState | undefined) => {
    setS((cur) => {
      if (!cur) return cur;
      const v = { ...cur, rest, updatedAt: now() };
      void db.sessions.put(v);
      return v;
    });
  }, []);

  if (s === undefined) return null;
  if (s === null) {
    return (
      <div className="page no-tabs">
        <TopBar title="Allenamento" back="/" />
        <Empty icon={<IRest weight="duotone" />} title="Nessun allenamento in corso"><Link className="btn primary" to="/plan?tab=workouts">Scegli una scheda</Link></Empty>
      </div>
    );
  }

  const updateEx = (exUid: string, patch: Partial<SessionExercise>) =>
    save({ ...s, exercises: s.exercises.map((e) => (e.uid === exUid ? { ...e, ...patch } : e)) });
  const updateSet = (ex: SessionExercise, i: number, patch: Partial<SetLog>) =>
    updateEx(ex.uid, { sets: ex.sets.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  /** Avvia la durata. Spuntare una serie o avviare una corsa prima di «Inizia» avvia comunque l'allenamento. */
  const began = (cur: Session): Session => (cur.pending ? { ...cur, pending: undefined, startedAt: now() } : cur);
  const begin = () => { unlockAudio(); feedback.setDone(); save(began(s)); };

  const toggleDone = (exIdx: number, setIdx: number) => {
    unlockAudio();
    const ex = s.exercises[exIdx];
    const set = ex.sets[setIdx];
    const done = !set.done;
    const exercises = s.exercises.map((e, i) => (i !== exIdx ? e : { ...e, sets: e.sets.map((x, j) => (j === setIdx ? { ...x, done, doneAt: done ? now() : undefined } : x)) }));
    let { rest, transition, transitions } = s;
    if (done) {
      // una serie di un altro esercizio chiude il cambio attrezzo in corso
      if (transition && transition.fromUid !== ex.uid) ({ transition, transitions } = closeTransition(s, ex.uid));
      const nextInEx = exercises[exIdx].sets.find((x, j) => j > setIdx && !x.done);
      if (nextInEx) {
        // altra serie dello stesso esercizio → recupero
        rest = ex.restSec > 0
          ? { endsAt: Date.now() + ex.restSec * 1000, durationSec: ex.restSec, label: describeSet(byId.get(ex.exerciseId), nextInEx, ex.tracking) }
          : undefined;
      } else {
        // esercizio finito → niente recupero, parte il cronometro del cambio esercizio
        rest = undefined;
        const nextEx = exercises.find((e, k) => k > exIdx && !blockDone(e, runs));
        if (nextEx) {
          const label = blockKind(nextEx) !== 'strength' ? blockTitle(nextEx) : describeSet(byId.get(nextEx.exerciseId), nextEx.sets.find((x) => !x.done), nextEx.tracking);
          transition = { startedAt: Date.now(), fromUid: ex.uid, toUid: nextEx.uid, label };
        }
      }
    } else if (transition?.fromUid === ex.uid) {
      transition = undefined; // tolta la spunta all'ultima serie: annulla il cambio esercizio
    }
    if (done) {
      setPop(`${ex.uid}:${setIdx}`);
      if (exercises[exIdx].sets.every((x) => x.done)) feedback.exerciseDone(); else feedback.setDone();
    }
    save({ ...(done ? began(s) : s), exercises, rest, transition, transitions });
  };

  /** Chiude il cambio esercizio registrandone la durata. */
  function closeTransition(cur: Session, toUid?: string) {
    const t = cur.transition!;
    const sec = Math.round((Date.now() - t.startedAt) / 1000);
    return { transition: undefined, transitions: [...(cur.transitions ?? []), { fromUid: t.fromUid, toUid: toUid ?? t.toUid, sec }] };
  }
  const endTransition = (toUid?: string) => { if (s.transition) save({ ...s, ...closeTransition(s, toUid) }); };

  const startRunBlock = async (ex: SessionExercise) => {
    unlockAudio();
    const preset = await resolvePreset(ex.run!);
    const runId = await startRun(preset, s.gymId, undefined, generateFartlek(preset), { sessionId: s.id, blockUid: ex.uid });
    if (!runId) return;
    const base = began(s.transition ? { ...s, ...closeTransition(s, ex.uid) } : s);
    save({ ...base, rest: undefined, exercises: base.exercises.map((e) => (e.uid === ex.uid ? { ...e, run: { ...e.run!, preset, runId } } : e)) });
    nav('/run/play');
  };

  /** Aggiorna un blocco; `starts` = il blocco ha avviato un cronometro, quindi parte anche l'allenamento. */
  const updateBlock = (exUid: string, patch: Partial<SessionExercise>, starts?: boolean) => {
    const base = starts ? began(s) : s;
    const next = { ...base, exercises: base.exercises.map((e) => (e.uid === exUid ? { ...e, ...patch } : e)) };
    // un blocco iniziato chiude il cambio esercizio in corso
    save(starts && next.transition ? { ...next, ...closeTransition(next, exUid) } : next);
  };
  const removeBlock = (ex: SessionExercise) => confirmAction(`Rimuovere "${blockTitle(ex)}" da questo allenamento?`) && save({ ...s, exercises: s.exercises.filter((x) => x.uid !== ex.uid) });
  const addSport = (sport: SportId) => {
    save({ ...s, exercises: [...s.exercises, { ...makeActivityItem(sport), sets: [] }] });
    setSportPicker(false);
  };

  const addExercises = (ids: string[]) => {
    const restSec = profile?.defaultRestSec ?? 90;
    const added: SessionExercise[] = ids.map((id) => {
      const tracking = byId.get(id)?.tracking ?? 'weight_reps';
      return { uid: uid(), exerciseId: id, tracking, restSec, sets: defaultSets(tracking).map((p) => ({ ...p, done: false, target: p })) };
    });
    save({ ...s, exercises: [...s.exercises, ...added] });
    setPicker(false);
  };

  const finish = async () => {
    const { done, total } = progressOf(s, runs);
    const anyTime = s.exercises.some((e) => (e.activity && activityElapsed(e.activity) > 0) || e.wod?.startedAt);
    if (done === 0 && !anyTime) {
      if (!confirmAction('Non hai completato nulla. Vuoi annullare l\'allenamento?')) return;
      await db.sessions.delete(s.id); nav('/', { replace: true }); return;
    }
    if (done < total && !confirmAction(`Hai completato ${done} su ${total}. Terminare l'allenamento?`)) return;

    // record personali: confronto con lo storico precedente (questa sessione non è ancora conclusa)
    const prs: Pr[] = [];
    for (const ex of s.exercises) {
      const sets = ex.sets.filter((x) => x.done && !x.warmup);
      if (!sets.length) continue;
      const hist = await exerciseHistory(ex.exerciseId);
      if (!hist.length) continue;
      const rec = recordsOf(hist);
      const name = exerciseName(byId.get(ex.exerciseId));
      const maxW = Math.max(...sets.map((x) => x.weight ?? 0));
      const bestE = Math.max(...sets.map((x) => (x.weight && x.reps ? e1rm(x.weight, x.reps) : 0)));
      const maxR = Math.max(...sets.map((x) => x.reps ?? 0));
      if (ex.tracking === 'weight_reps' && maxW > (rec.maxWeight ?? 0)) prs.push({ exerciseId: ex.exerciseId, text: `${name}: nuovo carico massimo ${fmtKg(maxW)}` });
      else if (ex.tracking === 'weight_reps' && bestE > (rec.bestE1rm ?? 0) + 0.01) prs.push({ exerciseId: ex.exerciseId, text: `${name}: nuovo massimale stimato ${fmtKg(Math.round(bestE * 10) / 10)}` });
      else if (ex.tracking === 'reps' && maxR > (rec.maxReps ?? 0)) prs.push({ exerciseId: ex.exerciseId, text: `${name}: ${maxR} ripetizioni, nuovo record` });
    }
    const t = now();
    // ferma i cronometri ancora in corso: il tempo fatto finora resta nel blocco
    const exercises = s.exercises.map((e) => (e.activity?.timerStartedAt ? { ...e, activity: { ...e.activity, durationSec: Math.round(activityElapsed(e.activity, t)), timerStartedAt: undefined } } : e));
    save({ ...s, exercises, endedAt: t, rest: undefined, transition: undefined });
    if (prs.length) feedback.personalRecord(); else feedback.workoutDone();
    setSummary({ prs });
  };

  const updateTemplate = async () => {
    if (!s.workoutId) return;
    const w = await db.workouts.get(s.workoutId);
    if (!w) return;
    const exercises = w.exercises.map((we) => {
      if (we.run || we.activity || we.wod) return we;
      const se = s.exercises.find((x) => x.exerciseId === we.exerciseId);
      if (!se) return we;
      return { ...we, sets: se.sets.map((x) => ({ reps: x.reps, weight: x.weight, durationSec: x.durationSec, warmup: x.warmup })) };
    });
    await db.workouts.put({ ...w, exercises, updatedAt: now() });
    nav(`/history/${s.id}`, { replace: true });
  };

  const discard = async () => {
    if (!confirmAction('Eliminare questo allenamento senza salvarlo?')) return;
    await db.sessions.delete(s.id);
    nav('/', { replace: true });
  };

  const elapsed = s.pending ? 0 : Math.floor(((s.endedAt ?? tick) - s.startedAt) / 1000);
  const runItems = s.exercises.filter((e) => e.run);
  const runsDone = runItems.filter((e) => runs?.get(e.uid)?.endedAt).length;
  const { done, total } = progressOf(s, runs);
  const onlySets = s.exercises.every((e) => blockKind(e) === 'strength');
  const hasSets = s.exercises.some((e) => blockKind(e) === 'strength');
  const load = sessionLoad(s);
  const trans = s.transitions ?? [];
  const avgTrans = trans.length ? trans.reduce((a, t) => a + t.sec, 0) / trans.length : 0;

  return (
    <div className="page no-tabs" style={{ paddingBottom: s.rest || s.transition ? 190 : undefined }}>
      <TopBar title={s.name} back="/" right={s.pending ? undefined : <button className="btn primary sm" onClick={finish}>Termina</button>} />
      {s.pending ? (
        <div className="card prep-card">
          <span className="eyebrow">Prepara l'allenamento</span>
          <p className="small muted">
            {s.exercises.length
              ? <>Controlla i blocchi, imposta serie e carichi. La durata parte quando premi <b>Inizia</b> (o quando avvii un cronometro).</>
              : <>Scegli gli esercizi che vuoi fare oggi. La durata parte solo quando premi <b>Inizia</b>.</>}
          </p>
          <PlaceSelect value={s.gymId} onChange={(gymId) => save({ ...s, gymId })} />
          {s.exercises.length
            ? <button className="btn primary block lg" onClick={begin}><IPlay weight="fill" /> Inizia allenamento</button>
            : <button className="btn primary block lg" onClick={() => setPicker(true)}><IPlus /> Scegli gli esercizi</button>}
        </div>
      ) : (
      <div className="card tight">
        <div className="grid3">
          <Stat value={<span className="tnum">{fmtClock(elapsed)}</span>} label="Durata" />
          <Stat value={`${done}/${total}`} label={onlySets ? 'Serie' : 'Completati'} />
          {hasSets ? <Stat value={`${fmtNum(sessionVolume(s) / 1000, 2)} t`} label="Volume" /> : <Stat value={`${s.exercises.length}`} label="Blocchi" />}
        </div>
        <div className="progress"><div style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      </div>
      )}

      {s.exercises.map((ex, i) => {
        if (ex.activity) {
          return <SessionActivityCard key={ex.uid} ex={ex} onChange={(activity, starts) => updateBlock(ex.uid, { activity }, starts)} onRemove={() => removeBlock(ex)} />;
        }
        if (ex.wod) {
          return <SessionWodCard key={ex.uid} ex={ex} byId={byId} onChange={(wod, starts) => updateBlock(ex.uid, { wod }, starts)} onRemove={() => removeBlock(ex)} />;
        }
        if (ex.run) {
          return <SessionRunCard key={ex.uid} ex={ex} run={runs?.get(ex.uid)} onStart={() => void startRunBlock(ex)}
            onRemove={() => confirmAction(`Rimuovere "${ex.run!.preset.name}" da questo allenamento?`) && save({ ...s, exercises: s.exercises.filter((x) => x.uid !== ex.uid) })} />;
        }
        const e = byId.get(ex.exerciseId);
        const two = ex.tracking !== 'weight_reps';
        const prev = last[ex.exerciseId];
        const allDone = ex.sets.every((x) => x.done);
        const isNext = s.transition?.toUid === ex.uid;
        return (
          <div key={ex.uid} className={`card ex-card ${allDone ? 'is-done' : ''} ${isNext ? 'is-next' : ''}`}
            // toccare un campo del prossimo esercizio (es. per impostare il peso) vale come "ho iniziato"
            onFocusCapture={() => { if (s.transition && s.transition.fromUid !== ex.uid) endTransition(ex.uid); }}>
            <div className="row">
              <Link to={`/exercises/${ex.exerciseId}`}><ExerciseThumb ex={e} size={48} /></Link>
              <div className="grow">
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <b>{exerciseName(e)}</b>
                  {allDone && <span className="done-badge"><ICheck weight="bold" /> Fatto</span>}
                  {isNext && <span className="next-badge">Prossimo</span>}
                </div>
                <div className="xsmall faint">
                  {prev ? `Ultima volta: ${summarizeSets(prev)}` : 'Prima volta'} · recupero {fmtDuration(ex.restSec)}
                </div>
              </div>
              <button className="icon-btn sm" aria-label="Rimuovi esercizio" onClick={() => confirmAction(`Rimuovere ${exerciseName(e)} da questo allenamento?`) && save({ ...s, exercises: s.exercises.filter((x) => x.uid !== ex.uid) })}><IClose /></button>
            </div>
            {ex.note && <p className="small muted"><INote /> {ex.note}</p>}

            <div className={`set-head ${two ? 'two' : ''}`}>
              <span>#</span>
              {ex.tracking === 'duration' ? <span>Durata</span> : <span>Reps</span>}
              {ex.tracking === 'weight_reps' && <span>Kg</span>}
              <span><ICheck weight="bold" /></span>
            </div>
            {ex.sets.map((x, j) => (
              <div key={j} className={`set-row ${two ? 'two' : ''} ${x.done ? 'done' : ''}`}>
                <span className={`idx ${x.warmup ? 'warm' : ''}`}>{x.warmup ? 'R' : ex.sets.slice(0, j + 1).filter((y) => !y.warmup).length}</span>
                {ex.tracking === 'duration'
                  ? <DurationInput compact seconds={x.durationSec} onChange={(v) => updateSet(ex, j, { durationSec: v })} />
                  : <NumInput value={x.reps} placeholder={x.target?.reps != null ? String(x.target.reps) : 'reps'} onChange={(v) => updateSet(ex, j, { reps: v })} />}
                {ex.tracking === 'weight_reps' && <NumInput value={x.weight} step={0.5} placeholder="kg" onChange={(v) => updateSet(ex, j, { weight: v })} />}
                <button className={`check ${x.done ? 'on' : ''} ${x.done && pop === `${ex.uid}:${j}` ? 'pop' : ''}`} aria-label={x.done ? 'Segna come non fatta' : 'Segna come fatta'} onClick={() => toggleDone(i, j)}><ICheck weight="bold" /></button>
              </div>
            ))}
            {ex.tracking === 'weight_reps' && ex.sets.some((x) => !x.warmup && x.target?.weight != null && x.weight != null && x.weight > x.target.weight) && (
              <p className="hint accent-text"><IIncrease /> Carico aumentato rispetto alla scheda: l'ultima volta hai completato tutte le serie.</p>
            )}
            <div className="row">
              <button className="btn sm" onClick={() => updateEx(ex.uid, { sets: [...ex.sets, { ...ex.sets[ex.sets.length - 1], done: false, doneAt: undefined, warmup: false }] })}>+ Serie</button>
              {ex.sets.length > 1 && !ex.sets[ex.sets.length - 1].done && (
                <button className="btn sm ghost" onClick={() => updateEx(ex.uid, { sets: ex.sets.slice(0, -1) })}><IMinus /> Serie</button>
              )}
            </div>
          </div>
        );
      })}

      {(!s.pending || s.exercises.length > 0) && (
        <div className="grid2">
          <button className="btn lg" onClick={() => setPicker(true)}><IPlus /> Esercizio</button>
          <button className="btn lg" onClick={() => setSportPicker(true)}><IPlus /> Sport</button>
        </div>
      )}
      {s.pending && s.exercises.length > 0 && <button className="btn primary block lg" onClick={begin}><IPlay weight="fill" /> Inizia allenamento</button>}
      <textarea className="input" placeholder="Note sull'allenamento (come ti sei sentito, dolori, ecc.)" value={s.note ?? ''} onChange={(e) => save({ ...s, note: e.target.value || undefined })} />
      <button className="btn danger block" onClick={discard}>Annulla allenamento</button>

      {s.rest && !summary && <RestTimer rest={s.rest} onChange={setRest} />}
      {s.transition && !s.rest && !summary && (
        <TransitionBar t={s.transition} onStart={() => endTransition()} onDismiss={() => save({ ...s, transition: undefined })} />
      )}
      {picker && <ExercisePicker onClose={() => setPicker(false)} onPick={addExercises} />}
      {sportPicker && (
        <Sheet title="Aggiungi sport" onClose={() => setSportPicker(false)}>
          <SportGrid onPick={addSport} includeGym={false} showAll={allSports} onShowAll={() => setAllSports(true)} />
        </Sheet>
      )}

      {summary && <Confetti count={summary.prs.length ? 180 : 90} />}
      {summary && (
        <Sheet title={<><IConfetti weight="duotone" className="accent-text" /> Allenamento completato</>} onClose={() => nav(`/history/${s.id}`, { replace: true })}
          footer={<button className="btn primary block lg" onClick={() => nav(`/history/${s.id}`, { replace: true })}>Fatto</button>}>
          <div className="grid3">
            <Stat value={fmtDuration(elapsed)} label="Durata" />
            {hasSets ? <Stat value={doneSets(s)} label="Serie" /> : <Stat value={`${done}/${total}`} label="Completati" />}
            {load != null ? <Stat value={fmtNum(load, 0)} label="Carico" /> : hasSets ? <Stat value={`${fmtNum(sessionVolume(s), 0)} kg`} label="Volume" /> : <Stat value="–" label="Carico" />}
          </div>
          <RpePicker value={s.rpe} onChange={(rpe) => save({ ...s, rpe })} />
          {!s.rpe && <p className="xsmall faint">Indica la fatica per calcolare il carico (minuti × fatica) e confrontare allenamenti diversi.</p>}
          {summary.prs.length > 0 && (
            <div className="card tight accent">
              <h3><ITrophy weight="fill" style={{ color: 'var(--warn)' }} /> Record personali</h3>
              {summary.prs.map((p, k) => <p key={k} className="small">{p.text}</p>)}
            </div>
          )}
          {trans.length > 0 && (
            <p className="small muted"><ITransition /> Cambi esercizio: {trans.length} · in media {fmtDuration(avgTrans)} · il più lungo {fmtDuration(Math.max(...trans.map((t) => t.sec)))}</p>
          )}
          {runsDone > 0 && <p className="small muted"><IRun /> Corse completate: {runsDone}</p>}
          {s.workoutId && (
            <button className="btn block" onClick={updateTemplate}>Aggiorna la scheda con i valori di oggi</button>
          )}
        </Sheet>
      )}
    </div>
  );
}
