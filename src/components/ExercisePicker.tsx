import { useMemo, useState } from 'react';
import { useExercises } from '../hooks';
import { exerciseName, filterExercises } from '../lib/exercises';
import { EQUIPMENT, MUSCLES, tr } from '../lib/i18n';
import { ExerciseThumb } from './ExerciseThumb';
import { ICheck } from './icons';
import { Sheet } from './ui';

const PAGE = 60;

export function ExercisePicker({ onClose, onPick, available, multi = true }: {
  onClose: () => void;
  onPick: (ids: string[]) => void;
  available?: string[]; // attrezzatura della palestra, per il filtro
  multi?: boolean;
}) {
  const { list, ready } = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [onlyGym, setOnlyGym] = useState(!!available?.length);
  const [selected, setSelected] = useState<string[]>([]);
  const [limit, setLimit] = useState(PAGE);

  const results = useMemo(
    () => filterExercises(list, { q, muscle, equipment, available: onlyGym ? available : undefined }),
    [list, q, muscle, equipment, onlyGym, available],
  );

  const toggle = (id: string) => {
    if (!multi) return onPick([id]);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  return (
    <Sheet
      title="Aggiungi esercizi"
      tall
      onClose={onClose}
      footer={multi ? (
        <button className="btn primary block lg" disabled={!selected.length} onClick={() => onPick(selected)}>
          Aggiungi {selected.length || ''} {selected.length === 1 ? 'esercizio' : 'esercizi'}
        </button>
      ) : undefined}
    >
      <input className="input" type="search" placeholder="Cerca (italiano o inglese)…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
      <div className="chips">
        <button className={`chip ${!muscle ? 'on' : ''}`} onClick={() => setMuscle('')}>Tutti</button>
        {Object.entries(MUSCLES).map(([k, v]) => (
          <button key={k} className={`chip ${muscle === k ? 'on' : ''}`} onClick={() => { setMuscle(muscle === k ? '' : k); setLimit(PAGE); }}>{v}</button>
        ))}
      </div>
      <div className="row">
        <select className="input grow" value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label="Attrezzatura">
          <option value="">Tutta l'attrezzatura</option>
          {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {!!available?.length && (
          <button className={`chip ${onlyGym ? 'on' : ''}`} onClick={() => setOnlyGym(!onlyGym)}>Solo questa palestra</button>
        )}
      </div>
      <p className="small faint">{ready ? `${results.length} esercizi` : 'Caricamento database…'}</p>
      <div className="list">
        {results.slice(0, limit).map((e) => {
          const on = selected.includes(e.id);
          return (
            <button key={e.id} className="list-item" onClick={() => toggle(e.id)} style={on ? { background: 'rgba(198,244,50,.08)' } : undefined}>
              <ExerciseThumb ex={e} size={44} />
              <div className="grow">
                <div className="ellipsis" style={{ fontWeight: 600 }}>{exerciseName(e)}</div>
                <div className="xsmall faint ellipsis">{e.primary.map((m) => tr(MUSCLES, m)).join(', ')} · {tr(EQUIPMENT, e.equipment)}</div>
              </div>
              {multi && <span className={`check ${on ? 'on' : ''}`} style={{ width: 32, height: 32, fontSize: '0.9rem' }}><ICheck weight="bold" /></span>}
            </button>
          );
        })}
      </div>
      {results.length > limit && <button className="btn block" onClick={() => setLimit(limit + PAGE)}>Mostra altri</button>}
    </Sheet>
  );
}
