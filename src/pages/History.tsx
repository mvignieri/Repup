import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { Empty, TopBar } from '../components/ui';
import { db } from '../db/db';
import { fmtDate, fmtDuration, fmtNum } from '../lib/format';
import { IChevron, IHistory, SPORT_TONE, SportIcon } from '../components/icons';
import { doneSets, sessionVolume } from '../lib/progression';
import type { SportId } from '../db/types';
import { sessionLoad, sessionSport } from '../lib/load';
import { itemsSummary } from '../lib/runblock';

type Item = { kind: 'w' | 'r'; id: string; at: number; title: string; sub: string; sport: SportId };

export default function History() {
  const items = useLiveQuery(async () => {
    const [sessions, runs, gyms] = await Promise.all([db.sessions.toArray(), db.runs.toArray(), db.gyms.toArray()]);
    const gymName = new Map(gyms.map((g) => [g.id, g.name]));
    const list: Item[] = [
      ...sessions.filter((s) => s.endedAt).map((s) => {
        const load = sessionLoad(s);
        const sets = doneSets(s);
        const parts = [
          fmtDuration((s.endedAt! - s.startedAt) / 1000),
          sets ? `${sets} serie · ${fmtNum(sessionVolume(s), 0)} kg` : s.exercises.length ? itemsSummary(s.exercises) : null,
          load != null ? `carico ${fmtNum(load, 0)}` : null,
          s.gymId ? gymName.get(s.gymId) : null,
        ];
        return { kind: 'w' as const, id: s.id, at: s.startedAt, title: s.name, sport: sessionSport(s), sub: parts.filter(Boolean).join(' · ') };
      }),
      ...runs.filter((r) => r.endedAt && !r.sessionId).map((r) => ({
        kind: 'r' as const, id: r.id, at: r.startedAt, title: r.name, sport: 'run' as const,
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
                  <div className={`thumb placeholder ico ${SPORT_TONE[i.sport]}`} style={{ width: 40, height: 40 }}><SportIcon sport={i.sport} weight="duotone" /></div>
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
