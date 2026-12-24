import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { Empty, TopBar } from '../components/ui';
import { db } from '../db/db';
import { fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { IChevron, IHistory, IRun, IWorkout } from '../components/icons';
import { doneSets, sessionVolume } from '../lib/progression';

type Item = { kind: 'w'; id: string; at: number; title: string; sub: string } | { kind: 'r'; id: string; at: number; title: string; sub: string };

export default function History() {
  const items = useLiveQuery(async () => {
    const [sessions, runs, gyms] = await Promise.all([db.sessions.toArray(), db.runs.toArray(), db.gyms.toArray()]);
    const gymName = new Map(gyms.map((g) => [g.id, g.name]));
    const list: Item[] = [
      ...sessions.filter((s) => s.endedAt).map((s) => ({
        kind: 'w' as const, id: s.id, at: s.startedAt, title: s.name,
        sub: `${fmtDuration((s.endedAt! - s.startedAt) / 1000)} · ${doneSets(s)} serie · ${fmtNum(sessionVolume(s), 0)} kg${s.gymId && gymName.get(s.gymId) ? ` · ${gymName.get(s.gymId)}` : ''}`,
      })),
      ...runs.filter((r) => r.endedAt).map((r) => ({
        kind: 'r' as const, id: r.id, at: r.startedAt, title: r.name,
        sub: `${fmtDuration(r.elapsedSec ?? 0)} · ${r.mode === 'treadmill' ? 'tapis roulant' : 'all\'aperto'} · ${r.completed ? 'completata' : 'interrotta'}`,
      })),
    ];
    return list.sort((a, b) => b.at - a.at);
  }, []);

  const groups = new Map<string, Item[]>();
  items?.forEach((i) => {
    const k = new Date(i.at).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    groups.set(k, [...(groups.get(k) ?? []), i]);
  });

  return (
    <div className="page">
      <TopBar title="Storico" back />
      {items?.length === 0 && <Empty icon={<IHistory weight="duotone" />} title="Nessun allenamento ancora"><p className="small">Gli allenamenti completati compariranno qui.</p></Empty>}
      {[...groups].map(([month, list]) => (
        <div key={month} className="col">
          <div className="section-title"><h2 style={{ textTransform: 'capitalize' }}>{month} · {list.length}</h2></div>
          <div className="list">
            {list.map((i) => {
              const inner = (
                <>
                  <div className={`thumb placeholder ico ${i.kind === 'w' ? 'lime' : 'orange'}`} style={{ width: 40, height: 40 }}>{i.kind === 'w' ? <IWorkout weight="duotone" /> : <IRun weight="duotone" />}</div>
                  <div className="grow">
                    <div style={{ fontWeight: 600 }}>{i.title}</div>
                    <div className="xsmall faint">{fmtDate(i.at, { weekday: 'short', day: 'numeric', month: 'short' })} · {i.sub}</div>
                  </div>
                </>
              );
              return i.kind === 'w'
                ? <Link key={i.id} className="list-item" to={`/history/${i.id}`}>{inner}<IChevron className="chev" /></Link>
                : <div key={i.id} className="list-item" style={{ cursor: 'default' }}>{inner}</div>;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
