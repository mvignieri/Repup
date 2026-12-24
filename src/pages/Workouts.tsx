import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { Empty, TopBar } from '../components/ui';
import { db, now, uid } from '../db/db';
import { useLocalStorage, useProfile } from '../hooks';
import { fmtDuration } from '../lib/format';
import { itemsSummary } from '../lib/runblock';
import { IChevron, IClipboard, IHistory, ILibrary, IPlay } from '../components/icons';
import { estimateWorkoutSec, startSession } from '../lib/session';

export default function Workouts() {
  const workouts = useLiveQuery(() => db.workouts.orderBy('updatedAt').reverse().toArray(), []);
  const profile = useProfile();
  const [gymId] = useLocalStorage<string | null>('currentGym', null);
  const nav = useNavigate();

  const create = async () => {
    const t = now();
    const id = uid();
    await db.workouts.add({ id, name: 'Nuova scheda', exercises: [], createdAt: t, updatedAt: t });
    nav(`/workouts/${id}?new=1`);
  };

  return (
    <div className="page">
      <TopBar title="Schede" right={<button className="btn primary sm" onClick={create}>+ Nuova</button>} />
      <div className="grid2">
        <Link className="card tight" to="/exercises"><b><ILibrary weight="duotone" style={{ color: 'var(--slow)' }} /> Esercizi</b><span className="xsmall muted">Libreria e progressi</span></Link>
        <Link className="card tight" to="/history"><b><IHistory weight="duotone" style={{ color: 'var(--steady)' }} /> Storico</b><span className="xsmall muted">Allenamenti svolti</span></Link>
      </div>
      {workouts?.length === 0 && (
        <Empty icon={<IClipboard weight="duotone" />} title="Nessuna scheda">
          <p className="small">Una scheda è un elenco di esercizi con serie, ripetizioni, carico e recupero.</p>
          <button className="btn primary" onClick={create}>Crea la prima scheda</button>
        </Empty>
      )}
      {workouts?.map((w) => (
        <div key={w.id} className="card">
          <Link to={`/workouts/${w.id}`} className="col" style={{ color: 'inherit', gap: 4 }}>
            <div className="row between">
              <h2>{w.name}</h2>
              <IChevron className="chev faint" />
            </div>
            <span className="small muted">
              {itemsSummary(w.exercises)} · {w.exercises.reduce((n, e) => n + e.sets.length, 0)} serie · ~{fmtDuration(estimateWorkoutSec(w))}
              {w.sharedFrom ? ` · condivisa da ${w.sharedFrom}` : ''}
            </span>
          </Link>
          <button className="btn primary" disabled={!w.exercises.length} onClick={async () => { if (await startSession(w, gymId ?? undefined, profile)) nav('/session'); }}>
            <IPlay weight="fill" /> Inizia
          </button>
        </div>
      ))}
    </div>
  );
}
