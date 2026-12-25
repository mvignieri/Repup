import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { Empty, TopBar } from '../components/ui';
import { db } from '../db/db';
import { IChevron, IGym, PlaceIcon } from '../components/icons';
import { placeKindLabel } from '../lib/sports';

/** I miei luoghi: palestre, campi, piscine, parchi… Il luogo è facoltativo in ogni allenamento. */
export default function Places() {
  const places = useLiveQuery(() => db.gyms.orderBy('name').toArray(), []);
  return (
    <div className="page">
      <TopBar title="I miei luoghi" back right={<Link className="btn primary sm" to="/places/new">+ Nuovo</Link>} />
      <p className="small muted">Dove ti alleni: palestra, campo, piscina, parco, casa. Puoi indicarli nel Piano e in ogni allenamento; per palestra e casa scegli anche l'attrezzatura disponibile.</p>
      {places?.length === 0 && (
        <Empty icon={<IGym weight="duotone" />} title="Nessun luogo">
          <Link className="btn primary" to="/places/new">Aggiungi un luogo</Link>
        </Empty>
      )}
      {!!places?.length && (
        <div className="list">
          {places.map((g) => (
            <Link key={g.id} className="list-item" to={`/places/${g.id}`}>
              <div className="thumb placeholder ico lime" style={{ width: 44, height: 44 }}><PlaceIcon kind={g.kind} weight="duotone" /></div>
              <div className="grow">
                <div style={{ fontWeight: 650 }}>{g.name}</div>
                <div className="xsmall faint">{placeKindLabel(g.kind)}{g.location ? ` · ${g.location}` : ''}</div>
              </div>
              <IChevron className="chev" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
