import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BarChart } from '../components/BarChart';
import { IChevron, ILoad, ITrophy, IWeight, SPORT_TONE, SportIcon } from '../components/icons';
import { LineChart } from '../components/LineChart';
import { Empty, ProfileButton, Stat, TopBar } from '../components/ui';
import { db } from '../db/db';
import { useExercises, useProfile } from '../hooks';
import { exerciseName } from '../lib/exercises';
import { fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { lastWeeks, loadTrend, toEntries } from '../lib/load';
import { e1rm } from '../lib/progression';
import { sportLabel } from '../lib/sports';

function trendText(ratio: number): { text: string; tone: string } {
  if (ratio < 0.8) return { text: 'Settimana più leggera del solito', tone: 'var(--slow)' };
  if (ratio <= 1.3) return { text: 'In linea con le ultime settimane', tone: 'var(--ok)' };
  if (ratio <= 1.5) return { text: 'Più carica del solito', tone: 'var(--warn)' };
  return { text: 'Molto più carica del solito: cura il recupero', tone: 'var(--danger)' };
}

export default function Progress() {
  const profile = useProfile();
  const { byId } = useExercises();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const runs = useLiveQuery(() => db.runs.toArray(), []);
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []);

  const entries = useMemo(() => (sessions && runs ? toEntries(sessions, runs) : []), [sessions, runs]);
  const weeks = useMemo(() => lastWeeks(entries, 8), [entries]);
  const cur = weeks[weeks.length - 1];
  const trend = loadTrend(weeks);
  const month = entries.filter((e) => e.startedAt >= Date.now() - 30 * 864e5);
  const monthDays = new Set(month.map((e) => new Date(e.startedAt).toDateString())).size;

  /** Record di carico per esercizio (dalle serie fatte), i più recenti prima. */
  const records = useMemo(() => {
    const best = new Map<string, { weight: number; reps: number; e1: number; date: number }>();
    for (const s of sessions ?? []) {
      if (!s.endedAt) continue;
      for (const ex of s.exercises) {
        for (const x of ex.sets) {
          if (!x.done || x.warmup || !x.weight || !x.reps) continue;
          const v = e1rm(x.weight, x.reps);
          const b = best.get(ex.exerciseId);
          if (!b || v > b.e1) best.set(ex.exerciseId, { weight: x.weight, reps: x.reps, e1: v, date: s.startedAt });
        }
      }
    }
    return [...best.entries()].sort((a, b) => b[1].date - a[1].date).slice(0, 8);
  }, [sessions]);

  if (!sessions || !runs) return null;
  const sportsThisWeek = [...cur.bySport.entries()].sort((a, b) => b[1].minutes - a[1].minutes);
  const maxMin = Math.max(1, ...sportsThisWeek.map(([, v]) => v.minutes));

  return (
    <div className="page">
      <TopBar title="Progressi" right={<ProfileButton name={profile?.name} />} />

      {!entries.length ? (
        <Empty icon={<ILoad weight="duotone" />} title="Ancora nessun allenamento">
          <p className="small">Qui vedrai il carico settimanale, il tempo per sport, i record e il peso. Inizia o registra un allenamento con il pulsante ＋.</p>
        </Empty>
      ) : (
        <>
          <div className="card">
            <div className="row between">
              <h3><ILoad className="accent-text" /> Carico settimanale</h3>
              <span className="tag">minuti × fatica</span>
            </div>
            <div className="grid3">
              <Stat value={fmtNum(cur.load, 0)} label="Questa sett." />
              <Stat value={trend ? fmtNum(trend.avg, 0) : '–'} label="Media 4 sett." />
              <Stat value={`${cur.count}`} label="Allenamenti" />
            </div>
            {trend && <p className="small" style={{ color: trendText(trend.ratio).tone }}>{trendText(trend.ratio).text} ({trend.ratio >= 1 ? '+' : ''}{fmtNum((trend.ratio - 1) * 100, 0)}%)</p>}
            <BarChart ariaLabel="Carico delle ultime 8 settimane"
              data={weeks.map((w) => ({ label: `Sett. ${fmtDate(w.from, { day: 'numeric', month: 'short' })}`, value: w.load, detail: `${w.count} allenamenti · ${fmtDuration(w.minutes * 60)}` }))}
              format={(v) => fmtNum(v, 0)} />
            {cur.count > cur.rated && (
              <p className="xsmall faint">{cur.count - cur.rated} {cur.count - cur.rated === 1 ? 'allenamento' : 'allenamenti'} di questa settimana senza fatica indicata: contano nel tempo ma non nel carico.</p>
            )}
          </div>

          {!!sportsThisWeek.length && (
            <div className="card">
              <h3>Questa settimana per sport</h3>
              {sportsThisWeek.map(([sport, v]) => (
                <div key={sport} className="sport-row">
                  <span className={`ico sm ${SPORT_TONE[sport]}`}><SportIcon sport={sport} weight="duotone" /></span>
                  <div className="grow col" style={{ gap: 4 }}>
                    <div className="row between"><b>{sportLabel(sport)}</b><span className="small muted tnum">{fmtDuration(v.minutes * 60)}{v.load ? ` · ${fmtNum(v.load, 0)}` : ''}</span></div>
                    <div className="meter"><div style={{ width: `${(v.minutes / maxMin) * 100}%` }} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <h3>Ultimi 30 giorni</h3>
            <div className="grid3">
              <Stat value={`${month.length}`} label="Allenamenti" />
              <Stat value={fmtDuration(month.reduce((a, e) => a + e.durationSec, 0))} label="Tempo" />
              <Stat value={`${monthDays}`} label="Giorni attivi" />
            </div>
          </div>
        </>
      )}

      {!!records.length && (
        <div className="card">
          <h3><ITrophy weight="fill" style={{ color: 'var(--warn)' }} /> Record di carico</h3>
          <div className="list">
            {records.map(([id, r]) => (
              <Link key={id} className="list-item" to={`/exercises/${id}`}>
                <span className="grow col" style={{ gap: 0 }}>
                  <b>{exerciseName(byId.get(id)) || 'Esercizio'}</b>
                  <span className="xsmall muted">{fmtNum(r.weight)} kg × {r.reps} · massimale stimato {fmtNum(r.e1, 1)} kg · {fmtDate(r.date)}</span>
                </span>
                <IChevron className="chev" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="row between">
          <h3><IWeight style={{ color: 'var(--slow)' }} /> Peso corporeo</h3>
          <Link className="small" to="/journal?tab=weight">Registra</Link>
        </div>
        {weights && weights.length >= 2
          ? <LineChart points={weights.map((w) => ({ x: new Date(w.date + 'T12:00:00').getTime(), y: w.kg }))} format={(y) => fmtNum(y)} formatX={(x) => fmtDate(x, { day: 'numeric', month: 'short' })} ariaLabel="Andamento del peso corporeo" />
          : <p className="small muted">Registra almeno due pesate dal Diario per vedere il grafico.</p>}
      </div>
    </div>
  );
}
