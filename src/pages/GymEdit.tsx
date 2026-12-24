import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { confirmAction, TopBar, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { Gym, ScheduleEntry, Weekday } from '../db/types';
import { EQUIPMENT, WEEKDAYS } from '../lib/i18n';
import { ICheck } from '../components/icons';
import { newPreset } from './RunEdit';

const ALL_EQUIPMENT = Object.keys(EQUIPMENT).filter((e) => e !== 'body only');

export default function GymEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();
  const existing = useLiveQuery(() => (isNew ? undefined : db.gyms.get(id!)), [id]);
  const workouts = useLiveQuery(() => db.workouts.orderBy('name').toArray(), []);
  const presets = useLiveQuery(() => db.runPresets.orderBy('name').toArray(), []);
  const [g, setG] = useState<Gym | null>(null);

  useEffect(() => {
    if (g) return;
    if (isNew) {
      const t = now();
      setG({ id: uid(), name: '', equipment: ALL_EQUIPMENT, schedule: [], createdAt: t, updatedAt: t });
    } else if (existing) setG(existing);
  }, [existing, isNew, g]);

  if (!g) return null;

  const setDay = async (weekday: Weekday, value: string) => {
    const rest = g.schedule.filter((s) => s.weekday !== weekday);
    if (value === 'new:workout' || value === 'new:run') {
      // Crea subito la scheda/il fartlek, lo assegna al giorno, salva la palestra e apre l'editor.
      const t = now();
      const refId = uid();
      if (value === 'new:workout') await db.workouts.add({ id: refId, name: `Scheda ${WEEKDAYS[weekday]}`, exercises: [], createdAt: t, updatedAt: t });
      else await db.runPresets.add({ ...newPreset(), id: refId });
      const kind: ScheduleEntry['kind'] = value === 'new:workout' ? 'workout' : 'run';
      const saved = { ...g, name: g.name.trim() || 'La mia palestra', schedule: [...rest, { weekday, kind, refId }], updatedAt: t };
      await db.gyms.put(saved);
      if (!localStorage.getItem('currentGym')) localStorage.setItem('currentGym', JSON.stringify(saved.id));
      setG(saved);
      if (isNew) nav(`/gyms/${saved.id}`, { replace: true });
      nav(value === 'new:workout' ? `/workouts/${refId}?new=1` : `/run/${refId}?back=1`);
      return;
    }
    if (value) {
      const [kind, refId] = value.split(':') as [ScheduleEntry['kind'], string];
      rest.push({ weekday, kind, refId });
    }
    setG({ ...g, schedule: rest });
  };

  const toggleEq = (e: string) => setG({ ...g, equipment: g.equipment.includes(e) ? g.equipment.filter((x) => x !== e) : [...g.equipment, e] });
  const eqCount = ALL_EQUIPMENT.filter((e) => g.equipment.includes(e)).length;

  const save = async () => {
    if (!g.name.trim()) return toast('Dai un nome alla palestra');
    await db.gyms.put({ ...g, name: g.name.trim(), updatedAt: now() });
    if (!localStorage.getItem('currentGym')) localStorage.setItem('currentGym', JSON.stringify(g.id));
    toast('Palestra salvata');
    nav(-1);
  };

  const remove = async () => {
    if (!confirmAction(`Eliminare la palestra "${g.name}"? Lo storico degli allenamenti resta.`)) return;
    await db.gyms.delete(g.id);
    nav('/gyms', { replace: true });
  };

  const days = g.schedule.length;
  return (
    <div className="page">
      <TopBar title={isNew ? 'Nuova palestra' : g.name || 'Palestra'} back right={<button className="btn primary sm" onClick={save}>Salva</button>} />
      <div className="card">
        <label className="field">Nome<input className="input" value={g.name} placeholder="Es. FitClub Centro" onChange={(e) => setG({ ...g, name: e.target.value })} autoFocus={isNew} /></label>
        <label className="field">Indirizzo / note (facoltativo)<input className="input" value={g.location ?? ''} onChange={(e) => setG({ ...g, location: e.target.value || undefined })} /></label>
      </div>

      <div className="card">
        <div className="row between">
          <h3>Piano settimanale</h3>
          <span className="tag accent">{days} {days === 1 ? 'giorno' : 'giorni'}/settimana</span>
        </div>
        <p className="small muted">Per ogni giorno scegli una scheda, un fartlek o riposo. Puoi anche crearne uno nuovo direttamente dal menu.</p>
        {([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((d) => {
          const cur = g.schedule.find((s) => s.weekday === d);
          return (
            <div key={d} className="row">
              <span style={{ width: 92, fontWeight: 600 }} className={cur ? '' : 'faint'}>{WEEKDAYS[d]}</span>
              <select className="input grow" value={cur ? `${cur.kind}:${cur.refId}` : ''} onChange={(e) => setDay(d, e.target.value)}>
                <option value="">Riposo</option>
                {!!workouts?.length && <optgroup label="Schede">{workouts.map((w) => <option key={w.id} value={`workout:${w.id}`}>{w.name}</option>)}</optgroup>}
                {!!presets?.length && <optgroup label="Corsa">{presets.map((p) => <option key={p.id} value={`run:${p.id}`}>{p.name}</option>)}</optgroup>}
                <optgroup label="Crea nuovo">
                  <option value="new:workout">+ Nuova scheda…</option>
                  <option value="new:run">+ Nuovo fartlek…</option>
                </optgroup>
              </select>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="row between">
          <h3>Attrezzatura disponibile</h3>
          <span className="tag accent">{eqCount}/{ALL_EQUIPMENT.length}</span>
        </div>
        <p className="small muted">Tocca per attivare o disattivare. Gli attrezzi con la spunta ci sono: serve a filtrare gli esercizi quando componi una scheda per questa palestra. Il corpo libero è sempre incluso.</p>
        <div className="row">
          <button className="btn sm" onClick={() => setG({ ...g, equipment: [...ALL_EQUIPMENT] })} disabled={eqCount === ALL_EQUIPMENT.length}>Seleziona tutto</button>
          <button className="btn sm" onClick={() => setG({ ...g, equipment: [] })} disabled={eqCount === 0}>Deseleziona tutto</button>
        </div>
        <div className="row wrap">
          {ALL_EQUIPMENT.map((e) => {
            const on = g.equipment.includes(e);
            return (
              <button key={e} className={`chip ${on ? 'on' : 'off'}`} aria-pressed={on} onClick={() => toggleEq(e)}>
                {on && <ICheck weight="bold" />}{EQUIPMENT[e]}
              </button>
            );
          })}
        </div>
      </div>

      {!isNew && <button className="btn danger block" onClick={remove}>Elimina palestra</button>}
    </div>
  );
}
