import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { Empty, TopBar } from '../components/ui';
import { db } from '../db/db';
import { IChevron, IGym } from '../components/icons';
import { WEEKDAYS_SHORT } from '../lib/i18n';

export default function Gyms() {
  const gyms = useLiveQuery(() => db.gyms.orderBy('name').toArray(), []);
  return (
    <div className="page">
      <TopBar title="Le mie palestre" back right={<Link className="btn primary sm" to="/gyms/new">+ Nuova</Link>} />
      {gyms?.length === 0 && (
        <Empty icon={<IGym weight="duotone" />} title="Nessuna palestra">
          <p className="small">Aggiungi le palestre dove ti alleni e per ognuna scegli giorni e schede.</p>
          <Link className="btn primary" to="/gyms/new">Aggiungi palestra</Link>
        </Empty>
      )}
      {!!gyms?.length && (
        <div className="list">
          {gyms.map((g) => (
            <Link key={g.id} className="list-item" to={`/gyms/${g.id}`}>
              <div className="thumb placeholder ico lime" style={{ width: 44, height: 44 }}><IGym weight="duotone" /></div>
              <div className="grow">
                <div style={{ fontWeight: 650 }}>{g.name}</div>
                <div className="xsmall faint">
                  {g.schedule.length ? [...g.schedule].sort((a, b) => a.weekday - b.weekday).map((s) => WEEKDAYS_SHORT[s.weekday]).join(' · ') : 'Nessun giorno pianificato'}
                  {g.location ? ` — ${g.location}` : ''}
                </div>
              </div>
              <IChevron className="chev" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
