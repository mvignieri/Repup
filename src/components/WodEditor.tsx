import { useState } from 'react';
import { uid } from '../db/db';
import type { Exercise, WodBlock, WodFormat, WodItem } from '../db/types';
import { exerciseName } from '../lib/exercises';
import { fmtNum } from '../lib/format';
import { WOD_FORMAT_HINT, WOD_FORMAT_LABEL } from '../lib/runblock';
import { ExercisePicker } from './ExercisePicker';
import { IClose, IPlus } from './icons';
import { NumInput, Segmented, UnitInput } from './ui';

type Unit = 'reps' | 'm' | 'cal';
const unitOf = (i: WodItem): Unit => (i.distanceM != null ? 'm' : i.calories != null ? 'cal' : 'reps');
const qtyOf = (i: WodItem) => i.distanceM ?? i.calories ?? i.reps;
const withQty = (i: WodItem, unit: Unit, q: number | undefined): WodItem => ({
  ...i, reps: unit === 'reps' ? q : undefined, distanceM: unit === 'm' ? q : undefined, calories: unit === 'cal' ? q : undefined,
});

/** Nome di un movimento: esercizio della libreria o testo libero. */
export function wodItemName(i: WodItem, byId: Map<string, Exercise>): string {
  return (i.exerciseId ? exerciseName(byId.get(i.exerciseId)) : '') || i.name || 'Movimento';
}

/** "21 Thruster 43 kg", "500 m SkiErg", "15 cal Air bike" */
export function wodItemText(i: WodItem, byId: Map<string, Exercise>): string {
  const n = wodItemName(i, byId);
  const q = qtyOf(i);
  const u = unitOf(i);
  const qty = q == null ? '' : u === 'm' ? `${fmtNum(q)} m ` : u === 'cal' ? `${fmtNum(q)} cal ` : `${fmtNum(q)} `;
  return `${qty}${n}${i.weight ? ` · ${fmtNum(i.weight)} kg` : ''}`;
}

/** Composizione di un WOD: formato, tempo o giri, elenco dei movimenti. */
export function WodEditor({ wod, onChange, byId }: { wod: WodBlock; onChange: (w: WodBlock) => void; byId: Map<string, Exercise> }) {
  const [picker, setPicker] = useState(false);
  const setItem = (k: number, i: WodItem) => onChange({ ...wod, items: wod.items.map((x, j) => (j === k ? i : x)) });

  return (
    <div className="col" style={{ gap: 10 }}>
      <input className="input" value={wod.name ?? ''} placeholder="Nome (facoltativo, es. Fran, Murph, Hyrox sim)" onChange={(e) => onChange({ ...wod, name: e.target.value || undefined })} />
      <Segmented<WodFormat> value={wod.format} options={(['amrap', 'emom', 'fortime', 'rounds'] as WodFormat[]).map((f) => [f, WOD_FORMAT_LABEL[f]])}
        onChange={(format) => onChange({ ...wod, format, minutes: wod.minutes ?? (format === 'amrap' ? 12 : format === 'emom' ? 10 : undefined), rounds: format === 'rounds' ? wod.rounds ?? 3 : wod.rounds })} />
      <p className="hint">{WOD_FORMAT_HINT[wod.format]}.</p>
      <div className="grid2">
        {wod.format === 'rounds' && <label className="field">Giri<UnitInput unit="round" value={wod.rounds} onChange={(rounds) => onChange({ ...wod, rounds })} /></label>}
        <label className="field">
          {wod.format === 'amrap' || wod.format === 'emom' ? 'Durata' : 'Tempo limite (facoltativo)'}
          <UnitInput unit="min" value={wod.minutes} onChange={(minutes) => onChange({ ...wod, minutes })} placeholder="–" />
        </label>
      </div>

      <span className="small muted">Movimenti{wod.format === 'emom' ? ' (a rotazione, uno per minuto se più di uno)' : ''}</span>
      {wod.items.map((it, k) => (
        <div key={it.uid} className="wod-row">
          {it.exerciseId
            ? <span className="wod-name">{wodItemName(it, byId)}</span>
            : <input className="input" value={it.name ?? ''} placeholder="Es. Wall ball, SkiErg" onChange={(e) => setItem(k, { ...it, name: e.target.value })} />}
          <NumInput value={qtyOf(it)} placeholder="qtà" onChange={(q) => setItem(k, withQty(it, unitOf(it), q))} />
          <select className="input" value={unitOf(it)} onChange={(e) => setItem(k, withQty(it, e.target.value as Unit, qtyOf(it)))}>
            <option value="reps">rip</option><option value="m">m</option><option value="cal">cal</option>
          </select>
          <NumInput value={it.weight} step={0.5} placeholder="kg" onChange={(weight) => setItem(k, { ...it, weight })} />
          <button className="icon-btn sm" aria-label="Rimuovi movimento" onClick={() => onChange({ ...wod, items: wod.items.filter((_, j) => j !== k) })}><IClose /></button>
        </div>
      ))}
      <div className="row">
        <button className="btn sm" onClick={() => onChange({ ...wod, items: [...wod.items, { uid: uid(), name: '', reps: 10 }] })}><IPlus /> Movimento</button>
        <button className="btn sm" onClick={() => setPicker(true)}><IPlus /> Dalla libreria</button>
      </div>
      {picker && <ExercisePicker onClose={() => setPicker(false)} onPick={(ids) => { onChange({ ...wod, items: [...wod.items, ...ids.map((id) => ({ uid: uid(), exerciseId: id, reps: 10 }))] }); setPicker(false); }} />}
    </div>
  );
}
