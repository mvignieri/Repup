import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { TopBar } from '../components/ui';
import { useExercises, useLocalStorage } from '../hooks';
import { exerciseName, filterExercises } from '../lib/exercises';
import { CATEGORIES, EQUIPMENT, MUSCLES, tr } from '../lib/i18n';

const PAGE = 60;

export default function Exercises() {
  const { list, ready } = useExercises();
  const [q, setQ] = useLocalStorage('exq', '');
  const [muscle, setMuscle] = useLocalStorage('exm', '');
  const [equipment, setEquipment] = useState('');
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const results = useMemo(() => filterExercises(list, { q, muscle, equipment, category }), [list, q, muscle, equipment, category]);

  return (
    <div className="page">
      <TopBar title="Esercizi" back right={<Link className="btn sm" to="/exercises/custom/new">+ Personale</Link>} />
      <input className="input" type="search" placeholder="Cerca tra oltre 1000 esercizi…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
      <div className="chips">
        <button className={`chip ${!muscle ? 'on' : ''}`} onClick={() => setMuscle('')}>Tutti</button>
        {Object.entries(MUSCLES).map(([k, v]) => (
          <button key={k} className={`chip ${muscle === k ? 'on' : ''}`} onClick={() => { setMuscle(muscle === k ? '' : k); setLimit(PAGE); }}>{v}</button>
        ))}
      </div>
      <div className="grid2">
        <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label="Attrezzatura">
          <option value="">Attrezzatura</option>
          {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categoria">
          <option value="">Categoria</option>
          {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <p className="small faint">{ready ? `${results.length} esercizi` : 'Caricamento…'}</p>
      <div className="list">
        {results.slice(0, limit).map((e) => (
          <Link key={e.id} className="list-item" to={e.source === 'custom' ? `/exercises/${e.id}` : `/exercises/${encodeURIComponent(e.id)}`}>
            <ExerciseThumb ex={e} />
            <div className="grow">
              <div className="ellipsis" style={{ fontWeight: 600 }}>{exerciseName(e)}</div>
              <div className="xsmall faint ellipsis">
                {e.nameIt && e.nameIt !== e.name ? `${e.name} · ` : ''}{e.primary.map((m) => tr(MUSCLES, m)).join(', ')} · {tr(EQUIPMENT, e.equipment)}
              </div>
            </div>
            {e.source === 'custom' && <span className="tag accent">mio</span>}
          </Link>
        ))}
      </div>
      {results.length > limit && <button className="btn block" onClick={() => setLimit(limit + PAGE)}>Mostra altri</button>}
      <p className="xsmall faint center">Database: free-exercise-db (pubblico dominio) e wger.de (CC-BY-SA 4.0).</p>
    </div>
  );
}
