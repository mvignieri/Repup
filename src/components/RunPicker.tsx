import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { RunPreset, RunType } from '../db/types';
import { fmtDuration } from '../lib/format';
import { runModeLabel, runTypeLabel } from '../lib/runblock';
import { IFartlek, IPlus, IRun, RunTypeIcon } from './icons';
import { Sheet } from './ui';

/** Scelta di una corsa (fartlek o corsa continua) da aggiungere a una scheda. */
export function RunPicker({ onClose, onPick, onCreate }: { onClose: () => void; onPick: (p: RunPreset) => void; onCreate: (type: RunType) => void }) {
  const presets = useLiveQuery(() => db.runPresets.orderBy('name').toArray(), []);
  return (
    <Sheet title="Aggiungi intervalli" onClose={onClose}>
      <div className="grid2">
        <button className="choice" onClick={() => onCreate('fartlek')}>
          <span className="ico orange"><IFartlek weight="duotone" /></span><b>Nuovo fartlek</b><span className="xsmall muted">Fasi veloci e lente casuali</span>
        </button>
        <button className="choice" onClick={() => onCreate('steady')}>
          <span className="ico violet"><IRun weight="duotone" /></span><b>Continuo</b><span className="xsmall muted">Ritmo costante per un tempo fisso</span>
        </button>
      </div>
      {!!presets?.length && <h3 className="section-label">I tuoi intervalli</h3>}
      <div className="list">
        {presets?.map((p) => (
          <button key={p.id} className="list-item" onClick={() => onPick(p)}>
            <span className="run-badge"><RunTypeIcon preset={p} weight="duotone" /></span>
            <span className="grow">
              <b>{p.name}</b><br />
              <span className="xsmall muted">{runTypeLabel(p)} · {runModeLabel(p)} · {fmtDuration(p.totalMin * 60)}</span>
            </span>
            <span className="chev"><IPlus /></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
