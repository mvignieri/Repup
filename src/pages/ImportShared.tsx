import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Empty, TopBar, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import { useExercises } from '../hooks';
import { exerciseName } from '../lib/exercises';
import { fmtDuration } from '../lib/format';
import { IWarning, RunTypeIcon } from '../components/icons';
import { IWod, SportIcon } from '../components/icons';
import { sportLabel } from '../lib/sports';
import { wodSummary } from '../lib/runblock';
import { decodePayload, type SharePayload } from '../lib/share';

export default function ImportShared() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { byId } = useExercises();
  const [p, setP] = useState<SharePayload | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const d = params.get('d');
    if (!d) { setErr('Link non valido.'); return; }
    decodePayload(d).then(setP).catch(() => setErr('Impossibile leggere il link: potrebbe essere incompleto.'));
  }, [params]);

  const hasProfile = async () => !!(await db.profile.get('me'));

  const doImport = async () => {
    if (!p) return;
    const t = now();
    if (p.type === 'workout') {
      const id = uid();
      await db.customExercises.bulkPut(p.customExercises);
      if (p.runPresets?.length) await db.runPresets.bulkPut(p.runPresets.map((r) => ({ ...r, updatedAt: t })));
      await db.workouts.add({ ...p.workout, id, sharedFrom: p.from, createdAt: t, updatedAt: t });
      toast('Scheda importata');
      nav((await hasProfile()) ? `/workouts/${id}` : '/', { replace: true });
    } else {
      const id = uid();
      await db.runPresets.add({ ...p.preset, id, createdAt: t, updatedAt: t });
      toast('Fartlek importato');
      nav((await hasProfile()) ? `/run/${id}` : '/', { replace: true });
    }
  };

  return (
    <div className="page no-tabs">
      <TopBar title="Importa" back="/" />
      {err && <Empty icon={<IWarning weight="duotone" />} title={err} />}
      {p?.type === 'workout' && (
        <div className="card">
          <span className="small muted">{p.from ? `${p.from} ti ha condiviso una scheda` : 'Scheda condivisa'}</span>
          <h2>{p.workout.name}</h2>
          {p.workout.description && <p className="small muted">{p.workout.description}</p>}
          <div className="col">
            {p.workout.exercises.map((e) => {
              if (e.run) return <div key={e.uid} className="row between small"><span><RunTypeIcon preset={e.run.preset} /> {e.run.preset.name}</span><span className="faint">{fmtDuration(e.run.preset.totalMin * 60)}</span></div>;
              if (e.activity) return <div key={e.uid} className="row between small"><span><SportIcon sport={e.activity.sport} /> {sportLabel(e.activity.sport)}</span><span className="faint">{e.activity.plannedMin ? `${e.activity.plannedMin} min` : ''}</span></div>;
              if (e.wod) return <div key={e.uid} className="row between small"><span><IWod /> {e.wod.name || 'WOD'}</span><span className="faint">{wodSummary(e.wod)}</span></div>;
              const ex = byId.get(e.exerciseId) ?? p.customExercises.find((c) => c.id === e.exerciseId);
              return <div key={e.uid} className="row between small"><span>{exerciseName(ex)}</span><span className="faint">{e.sets.length} serie</span></div>;
            })}
          </div>
          <button className="btn primary block lg" onClick={doImport}>Importa scheda</button>
        </div>
      )}
      {p?.type === 'run' && (
        <div className="card">
          <span className="small muted">{p.from ? `${p.from} ti ha condiviso un fartlek` : 'Fartlek condiviso'}</span>
          <h2>{p.preset.name}</h2>
          <p className="small muted">
            {p.preset.mode === 'treadmill' ? 'Tapis roulant' : 'All\'aperto'} · {fmtDuration(p.preset.totalMin * 60)} · veloce {fmtDuration(p.preset.fast.minSec)}–{fmtDuration(p.preset.fast.maxSec)} · lento {fmtDuration(p.preset.slow.minSec)}–{fmtDuration(p.preset.slow.maxSec)}
          </p>
          <button className="btn primary block lg" onClick={doImport}>Importa fartlek</button>
        </div>
      )}
    </div>
  );
}
