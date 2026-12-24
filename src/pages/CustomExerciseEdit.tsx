import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { confirmAction, TopBar, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { CustomExercise, Tracking } from '../db/types';
import { CATEGORIES, EQUIPMENT, MUSCLES, TRACKING } from '../lib/i18n';

export default function CustomExerciseEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();
  const existing = useLiveQuery(() => (isNew ? undefined : db.customExercises.get(id!)), [id]);
  const [e, setE] = useState<CustomExercise | null>(null);

  useEffect(() => {
    if (e) return;
    if (isNew) {
      const t = now();
      setE({ id: `custom-${uid()}`, name: '', category: 'strength', equipment: 'machine', level: 'beginner', primary: [], secondary: [], instructions: [], images: [], tracking: 'weight_reps', source: 'custom', createdAt: t, updatedAt: t });
    } else if (existing) setE(existing);
  }, [existing, isNew, e]);
  if (!e) return null;

  const onPhoto = async (file?: File) => {
    if (!file) return;
    // ridimensiona a max 600px e salva come data URL (resta offline nel database)
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    setE({ ...e, images: [c.toDataURL('image/jpeg', 0.8)] });
  };

  const save = async () => {
    if (!e.name.trim()) return toast('Inserisci un nome');
    await db.customExercises.put({ ...e, name: e.name.trim(), nameIt: e.name.trim(), instructions: e.instructions.map((l) => l.trim()).filter(Boolean), updatedAt: now() });
    toast('Esercizio salvato');
    nav(-1);
  };

  const remove = async () => {
    if (!confirmAction('Eliminare questo esercizio? Resterà nello storico ma senza nome.')) return;
    await db.customExercises.delete(e.id);
    nav('/exercises', { replace: true });
  };

  const toggleMuscle = (m: string) => setE({ ...e, primary: e.primary.includes(m) ? e.primary.filter((x) => x !== m) : [...e.primary, m] });

  return (
    <div className="page">
      <TopBar title={isNew ? 'Nuovo esercizio' : 'Modifica esercizio'} back right={<button className="btn primary sm" onClick={save}>Salva</button>} />
      <div className="card">
        <label className="field">Nome<input className="input" value={e.name} placeholder="Es. Panca piana Technogym" onChange={(ev) => setE({ ...e, name: ev.target.value })} /></label>
        <label className="field">Come si registra
          <select className="input" value={e.tracking} onChange={(ev) => setE({ ...e, tracking: ev.target.value as Tracking })}>
            {Object.entries(TRACKING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <div className="grid2">
          <label className="field">Attrezzatura
            <select className="input" value={e.equipment} onChange={(ev) => setE({ ...e, equipment: ev.target.value })}>
              {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="field">Categoria
            <select className="input" value={e.category} onChange={(ev) => setE({ ...e, category: ev.target.value })}>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="card">
        <h3>Muscoli principali</h3>
        <div className="row wrap">{Object.entries(MUSCLES).map(([k, v]) => <button key={k} className={`chip ${e.primary.includes(k) ? 'on' : ''}`} onClick={() => toggleMuscle(k)}>{v}</button>)}</div>
      </div>
      <div className="card">
        <h3>Foto (facoltativa)</h3>
        {e.images[0] && <img src={e.images[0]} alt="" className="ex-img" />}
        <input type="file" accept="image/*" onChange={(ev) => onPhoto(ev.target.files?.[0])} />
      </div>
      <div className="card">
        <label className="field">Istruzioni (una per riga)
          <textarea className="input" value={e.instructions.join('\n')} onChange={(ev) => setE({ ...e, instructions: ev.target.value.split('\n') })} />
        </label>
      </div>
      {!isNew && <button className="btn danger block" onClick={remove}>Elimina esercizio</button>}
    </div>
  );
}
