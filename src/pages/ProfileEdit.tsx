import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NumInput, RestPicker, Segmented, TopBar, useToast } from '../components/ui';
import { db, now } from '../db/db';
import type { Profile } from '../db/types';
import { useProfile } from '../hooks';
import { todayISO } from '../lib/format';
import { EXPERIENCES, GOALS, SEXES } from '../lib/profile';

export default function ProfileEdit() {
  const profile = useProfile();
  const [p, setP] = useState<Profile>();
  const toast = useToast();
  const nav = useNavigate();
  useEffect(() => { if (profile && !p) setP(profile); }, [profile, p]);
  if (!p) return null;
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP({ ...p, [k]: v });

  const save = async () => {
    await db.profile.put({ ...p, name: p.name.trim() || 'Atleta', updatedAt: now() });
    toast('Profilo salvato');
    nav(-1);
  };

  return (
    <div className="page">
      <TopBar title="Profilo" back right={<button className="btn primary sm" onClick={save}>Salva</button>} />
      <div className="card">
        <label className="field">Nome<input className="input" value={p.name} onChange={(e) => set('name', e.target.value)} /></label>
        <div className="field"><span>Sesso</span><Segmented value={p.sex} options={SEXES} onChange={(v) => set('sex', v)} /></div>
        <label className="field">Data di nascita<input className="input" type="date" max={todayISO()} value={p.birthDate ?? ''} onChange={(e) => set('birthDate', e.target.value || undefined)} /></label>
        <label className="field">Altezza (cm)<NumInput value={p.heightCm} onChange={(v) => set('heightCm', v)} /></label>
        <p className="xsmall faint">Il peso corporeo si registra nel Diario, così ne vedi l'andamento.</p>
      </div>
      <div className="card">
        <label className="field">Obiettivo
          <select className="input" value={p.goal} onChange={(e) => set('goal', e.target.value as Profile['goal'])}>
            {GOALS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </label>
        <label className="field">Esperienza
          <select className="input" value={p.experience} onChange={(e) => set('experience', e.target.value as Profile['experience'])}>
            {EXPERIENCES.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </label>
      </div>
      <div className="card">
        <h3>Preferenze allenamento</h3>
        <RestPicker label="Recupero predefinito tra le serie" seconds={p.defaultRestSec} onChange={(v) => set('defaultRestSec', v)} />
        <label className="field">Incremento di carico suggerito (kg)<NumInput value={p.weightStep} step={0.25} onChange={(v) => set('weightStep', v ?? 2.5)} /></label>
        <label className="row between"><span>Suoni (beep timer)</span><input type="checkbox" checked={p.sound} onChange={(e) => set('sound', e.target.checked)} /></label>
        <label className="row between"><span>Avvisi vocali</span><input type="checkbox" checked={p.voice} onChange={(e) => set('voice', e.target.checked)} /></label>
      </div>
    </div>
  );
}
