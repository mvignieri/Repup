import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/db';
import type { SportId } from '../db/types';
import { useProfile } from '../hooks';
import { fmtDuration } from '../lib/format';
import { itemsSummary, runModeLabel, runTypeLabel } from '../lib/runblock';
import { estimateWorkoutSec } from '../lib/session';
import { sportLabel } from '../lib/sports';
import { startActivity, startFree, startInterval, startWorkout } from '../lib/start';
import { IChevron, ILog, IWorkout, RunTypeIcon, SPORT_TONE, SportIcon } from './icons';
import { Sheet } from './ui';

/** Il pulsante ＋ della tab bar: iniziare subito un allenamento o registrarne uno già fatto. */
export function QuickAdd({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const profile = useProfile();
  const workouts = useLiveQuery(() => db.workouts.orderBy('updatedAt').reverse().limit(4).toArray(), []);
  const presets = useLiveQuery(() => db.runPresets.toArray().then((l) => l.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3)), []);
  const sports = (profile?.sports ?? ['gym']).filter((s) => s !== 'gym') as SportId[];

  const go = async (p: Promise<string | null>) => {
    if (await p) { onClose(); nav('/session'); }
  };

  return (
    <Sheet title="Nuovo allenamento" onClose={onClose}>
      <button className="list-item quick-log" onClick={() => { onClose(); nav('/log'); }}>
        <span className="ico violet sm"><ILog weight="duotone" /></span>
        <span className="grow col" style={{ gap: 0 }}><b>Registra un allenamento già fatto</b><span className="xsmall muted">Partita, allenamento al campo, nuotata… in pochi secondi</span></span>
        <IChevron className="chev" />
      </button>

      <h3 className="section-label">Inizia ora</h3>
      <div className="sport-grid">
        <button className="sport-tile" onClick={() => go(startFree(profile))}>
          <span className="ico lime"><IWorkout weight="duotone" /></span><b>Palestra</b><span className="xsmall muted">Esercizi a scelta</span>
        </button>
        {sports.map((s) => (
          <button key={s} className="sport-tile" onClick={() => go(startActivity(s, profile))}>
            <span className={`ico ${SPORT_TONE[s]}`}><SportIcon sport={s} weight="duotone" /></span><b>{sportLabel(s)}</b><span className="xsmall muted">Cronometro e note</span>
          </button>
        ))}
      </div>

      {!!workouts?.length && <h3 className="section-label">Da una scheda</h3>}
      {!!workouts?.length && <div className="list">
        {workouts.map((w) => (
          <button key={w.id} className="list-item" disabled={!w.exercises.length} onClick={() => go(startWorkout(w, profile))}>
            <span className="grow col" style={{ gap: 0 }}><b>{w.name}</b><span className="xsmall muted">{itemsSummary(w.exercises)} · ~{fmtDuration(estimateWorkoutSec(w))}</span></span>
            <IChevron className="chev" />
          </button>
        ))}
      </div>}

      {!!presets?.length && <h3 className="section-label">Intervalli</h3>}
      {!!presets?.length && <div className="list">
        {presets.map((p) => (
          <button key={p.id} className="list-item" onClick={() => go(startInterval(p, profile))}>
            <span className="run-badge"><RunTypeIcon preset={p} weight="duotone" /></span>
            <span className="grow col" style={{ gap: 0 }}><b>{p.name}</b><span className="xsmall muted">{runTypeLabel(p)} · {runModeLabel(p)} · {fmtDuration(p.totalMin * 60)}</span></span>
            <IChevron className="chev" />
          </button>
        ))}
      </div>}
      <button className="btn ghost block" onClick={() => { onClose(); nav('/plan'); }}>Tutte le schede e gli intervalli</button>
    </Sheet>
  );
}
