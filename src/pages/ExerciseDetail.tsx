import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExerciseAnimation } from '../components/ExerciseThumb';
import { LineChart } from '../components/LineChart';
import { Segmented, Stat, TopBar } from '../components/ui';
import { useExercises } from '../hooks';
import { exerciseName } from '../lib/exercises';
import { fmtDate, fmtDuration, fmtKg, fmtNum } from '../lib/format';
import { CATEGORIES, EQUIPMENT, LEVELS, MUSCLES, TRACKING, tr } from '../lib/i18n';
import { exerciseHistory, recordsOf, type ExerciseHistoryPoint } from '../lib/progression';

type Metric = 'e1rm' | 'weight' | 'volume' | 'reps' | 'duration';

export default function ExerciseDetail() {
  const { id } = useParams();
  const { byId, ready } = useExercises();
  const ex = byId.get(decodeURIComponent(id!));
  const [hist, setHist] = useState<ExerciseHistoryPoint[]>([]);
  const [lang, setLang] = useState<'it' | 'en'>('it');
  const [metric, setMetric] = useState<Metric>('e1rm');

  useEffect(() => { if (ex) void exerciseHistory(ex.id).then(setHist); }, [ex]);
  useEffect(() => { if (ex) setMetric(ex.tracking === 'weight_reps' ? 'e1rm' : ex.tracking === 'reps' ? 'reps' : 'duration'); }, [ex]);

  if (!ready) return null;
  if (!ex) return <div className="page"><TopBar title="Esercizio non trovato" back /></div>;

  const rec = recordsOf(hist);
  const instructions = lang === 'it' && ex.instructionsIt?.length ? ex.instructionsIt : ex.instructions;
  const metrics: [Metric, string][] = ex.tracking === 'weight_reps'
    ? [['e1rm', 'Massimale stim.'], ['weight', 'Carico max'], ['volume', 'Volume']]
    : ex.tracking === 'reps' ? [['reps', 'Ripetizioni']] : [['duration', 'Durata']];
  const value = (p: ExerciseHistoryPoint) => ({ e1rm: p.bestE1rm, weight: p.maxWeight, volume: p.volume, reps: p.maxReps, duration: p.maxDuration }[metric]);
  const points = hist.map((p) => ({ x: p.date, y: value(p) ?? NaN })).filter((p) => Number.isFinite(p.y));
  const fmt = (y: number) => (metric === 'duration' ? fmtDuration(y) : metric === 'reps' ? fmtNum(y, 0) : `${fmtNum(y, metric === 'volume' ? 0 : 1)}`);

  return (
    <div className="page">
      <TopBar title={exerciseName(ex)} back right={ex.source === 'custom' ? <Link className="btn sm" to={`/exercises/custom/${ex.id}`}>Modifica</Link> : undefined} />
      <ExerciseAnimation ex={ex} />
      {ex.nameIt && ex.nameIt !== ex.name && <p className="small faint">{ex.name}</p>}
      <div className="row wrap">
        {ex.primary.map((m) => <span key={m} className="tag accent">{tr(MUSCLES, m)}</span>)}
        {ex.secondary.map((m) => <span key={m} className="tag">{tr(MUSCLES, m)}</span>)}
      </div>
      <div className="card tight">
        <div className="grid2 small">
          <div><span className="faint">Attrezzatura</span><br />{tr(EQUIPMENT, ex.equipment)}</div>
          <div><span className="faint">Categoria</span><br />{tr(CATEGORIES, ex.category)}</div>
          <div><span className="faint">Livello</span><br />{tr(LEVELS, ex.level)}</div>
          <div><span className="faint">Si registra</span><br />{tr(TRACKING, ex.tracking)}</div>
        </div>
      </div>

      <div className="section-title"><h2>I tuoi progressi</h2></div>
      {hist.length === 0 ? (
        <p className="small muted">Ancora nessun dato: completa una serie di questo esercizio in un allenamento.</p>
      ) : (
        <div className="card">
          <div className="grid3">
            {ex.tracking === 'weight_reps' && <Stat value={fmtKg(rec.maxWeight)} label="Carico max" />}
            {ex.tracking === 'weight_reps' && <Stat value={fmtKg(rec.bestE1rm && Math.round(rec.bestE1rm * 10) / 10)} label="1RM stimato" />}
            {ex.tracking !== 'duration' && <Stat value={rec.maxReps ?? '–'} label="Reps max" />}
            {ex.tracking === 'duration' && <Stat value={fmtDuration(rec.maxDuration ?? 0)} label="Durata max" />}
            <Stat value={hist.length} label="Sessioni" />
          </div>
          {metrics.length > 1 && <Segmented value={metric} options={metrics} onChange={setMetric} />}
          {points.length >= 2
            ? <LineChart points={points} format={fmt} formatX={(x) => fmtDate(x, { day: 'numeric', month: 'short' })} ariaLabel={`Andamento ${metrics.find((m) => m[0] === metric)?.[1]}`} />
            : <p className="small muted">Il grafico compare dalla seconda sessione.</p>}
          <div className="col">
            {[...hist].reverse().slice(0, 8).map((p) => (
              <Link key={p.sessionId} to={`/history/${p.sessionId}`} className="row between small" style={{ color: 'inherit' }}>
                <span className="faint">{fmtDate(p.date)}</span>
                <span className="tnum">{p.sets.map((s) => (ex.tracking === 'duration' ? fmtDuration(s.durationSec ?? 0) : `${s.reps ?? 0}${s.weight != null && ex.tracking === 'weight_reps' ? `×${fmtNum(s.weight)}` : ''}`)).join(' · ')}</span>
              </Link>
            ))}
          </div>
          {ex.tracking === 'weight_reps' && <p className="hint">1RM stimato con la formula di Epley: peso × (1 + ripetizioni/30).</p>}
        </div>
      )}

      {instructions.length > 0 && (
        <>
          <div className="section-title">
            <h2>Esecuzione</h2>
            {ex.instructionsIt?.length ? <Segmented value={lang} options={[['it', 'IT'], ['en', 'EN']]} onChange={setLang} /> : <span className="tag">in inglese</span>}
          </div>
          <ol className="card" style={{ paddingLeft: 32, margin: 0 }}>
            {instructions.map((t, i) => <li key={i} className="small" style={{ marginBottom: 6 }}>{t}</li>)}
          </ol>
        </>
      )}
      {ex.license && <p className="xsmall faint">Fonte: wger.de – {ex.license}</p>}
    </div>
  );
}
