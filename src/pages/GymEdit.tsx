import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { confirmAction, TopBar, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { Gym, PlaceKind } from '../db/types';
import { EQUIPMENT } from '../lib/i18n';
import { PLACE_KINDS, placeHasEquipment } from '../lib/sports';
import { ICheck, PlaceIcon } from '../components/icons';

const ALL_EQUIPMENT = Object.keys(EQUIPMENT).filter((e) => e !== 'body only');

/** Modifica di un luogo. Il programma settimanale non sta più qui ma nel Piano. */
export default function PlaceEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();
  const existing = useLiveQuery(() => (isNew ? undefined : db.gyms.get(id!)), [id]);
  const [g, setG] = useState<Gym | null>(null);

  useEffect(() => {
    if (g) return;
    if (isNew) {
      const t = now();
      setG({ id: uid(), name: '', kind: 'gym', equipment: ALL_EQUIPMENT, schedule: [], createdAt: t, updatedAt: t });
    } else if (existing) setG(existing);
  }, [existing, isNew, g]);

  if (!g) return null;

  const toggleEq = (e: string) => setG({ ...g, equipment: g.equipment.includes(e) ? g.equipment.filter((x) => x !== e) : [...g.equipment, e] });
  const eqCount = ALL_EQUIPMENT.filter((e) => g.equipment.includes(e)).length;
  const setKind = (kind: PlaceKind) => setG({ ...g, kind, equipment: kind === 'home' && g.kind !== 'home' ? [] : g.equipment });

  const save = async () => {
    if (!g.name.trim()) return toast('Dai un nome al luogo');
    await db.gyms.put({ ...g, name: g.name.trim(), updatedAt: now() });
    toast('Luogo salvato');
    nav(-1);
  };

  const remove = async () => {
    if (!confirmAction(`Eliminare "${g.name}"? Gli allenamenti già fatti restano nello storico.`)) return;
    await db.gyms.delete(g.id);
    const p = await db.profile.get('me');
    if (p?.plan?.some((e) => e.placeId === g.id)) await db.profile.update('me', { plan: p.plan.map((e) => (e.placeId === g.id ? { ...e, placeId: undefined } : e)), updatedAt: now() });
    nav('/places', { replace: true });
  };

  return (
    <div className="page">
      <TopBar title={isNew ? 'Nuovo luogo' : g.name || 'Luogo'} back right={<button className="btn primary sm" onClick={save}>Salva</button>} />
      <div className="card">
        <label className="field">Nome<input className="input" value={g.name} placeholder="Es. FitClub Centro, Campo comunale, Piscina Italia" onChange={(e) => setG({ ...g, name: e.target.value })} autoFocus={isNew} /></label>
        <span className="small muted">Tipo</span>
        <div className="chips">
          {PLACE_KINDS.map((k) => (
            <button key={k.id} className={`chip ${(g.kind ?? 'gym') === k.id ? 'on' : ''}`} onClick={() => setKind(k.id)}><PlaceIcon kind={k.id} /> {k.label}</button>
          ))}
        </div>
        <label className="field">Indirizzo / note (facoltativo)<input className="input" value={g.location ?? ''} onChange={(e) => setG({ ...g, location: e.target.value || undefined })} /></label>
      </div>

      {placeHasEquipment(g.kind) && (
        <div className="card">
          <div className="row between">
            <h3>Attrezzatura disponibile</h3>
            <span className="tag accent">{eqCount}/{ALL_EQUIPMENT.length}</span>
          </div>
          <p className="small muted">Tocca per attivare o disattivare. Serve a filtrare gli esercizi quando componi una scheda. Il corpo libero è sempre incluso.</p>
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
      )}

      {!isNew && <button className="btn danger block" onClick={remove}>Elimina luogo</button>}
    </div>
  );
}
