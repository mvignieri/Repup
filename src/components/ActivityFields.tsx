import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../db/db';
import type { FieldValue, SportId } from '../db/types';
import { useProfile } from '../hooks';
import { derivedValues, GROUP_LABEL, RPE_LABELS, SPORTS, sportDef, type SportGroup } from '../lib/sports';
import { SPORT_TONE, SportIcon } from './icons';
import { NumInput } from './ui';

/** Campi specifici dello sport (minuti giocati, km, vasca…), più i valori calcolati. */
export function ActivityFields({ sport, fields, durationSec, onChange }: {
  sport: SportId; fields?: Record<string, FieldValue>; durationSec?: number; onChange: (f: Record<string, FieldValue>) => void;
}) {
  const defs = sportDef(sport).fields;
  const set = (k: string, v: FieldValue | undefined) => {
    const next = { ...(fields ?? {}) };
    if (v == null || v === '') delete next[k]; else next[k] = v;
    onChange(next);
  };
  const derived = derivedValues(sport, fields, durationSec);
  if (!defs.length) return null;
  return (
    <div className="fields-grid">
      {defs.map((f) => (
        <label key={f.key} className={`field ${f.type === 'text' ? 'wide' : ''}`}>
          {f.label}
          {f.type === 'number' && (
            <span className="dur-field unit">
              <NumInput value={typeof fields?.[f.key] === 'number' ? (fields[f.key] as number) : undefined} step={f.step ?? 1} placeholder="–" onChange={(v) => set(f.key, v)} />
              {f.unit && <span>{f.unit}</span>}
            </span>
          )}
          {f.type === 'select' && (
            <select className="input" value={String(fields?.[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value || undefined)}>
              <option value="">–</option>
              {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          )}
          {f.type === 'text' && (
            <input className="input" value={String(fields?.[f.key] ?? '')} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
          )}
        </label>
      ))}
      {derived.map((d) => (
        <div key={d.label} className="field derived">{d.label}<b className="tnum">{d.value}</b></div>
      ))}
    </div>
  );
}

/** Fatica percepita 1–10: serve al carico (minuti × fatica). */
export function RpePicker({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row between">
        <span className="small muted">Quanto è stato faticoso?</span>
        <b className="small accent-text">{value ? `${value} · ${RPE_LABELS[value]}` : 'non indicato'}</b>
      </div>
      <div className="rpe">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" className={`rpe-dot ${value === n ? 'on' : ''}`} style={{ ['--i' as string]: n }} aria-label={`${n}: ${RPE_LABELS[n]}`} aria-pressed={value === n}
            onClick={() => onChange(value === n ? undefined : n)}>{n}</button>
        ))}
      </div>
    </div>
  );
}

/** Scelta del luogo (facoltativa). */
export function PlaceSelect({ value, onChange, label = 'Luogo' }: { value?: string; onChange: (id: string | undefined) => void; label?: string }) {
  const places = useLiveQuery(() => db.gyms.orderBy('name').toArray(), []);
  return (
    <label className="field">
      {label}
      <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">Nessuno</option>
        {places?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {places?.length === 0 && <span className="xsmall faint">Aggiungi i tuoi luoghi da <Link to="/places">Profilo → Luoghi</Link>.</span>}
    </label>
  );
}

/** Griglia di sport: prima quelli praticati, poi (aprendo "Altri sport") tutti gli altri raggruppati. */
export function SportGrid({ value, onPick, includeGym = true, showAll = false, onShowAll }: {
  value?: SportId; onPick: (s: SportId) => void; includeGym?: boolean; showAll?: boolean; onShowAll?: () => void;
}) {
  const profile = useProfile();
  const mine = (profile?.sports ?? ['gym']).filter((s) => includeGym || s !== 'gym');
  const tile = (s: SportId) => (
    <button key={s} type="button" className={`sport-tile ${value === s ? 'on' : ''}`} onClick={() => onPick(s)}>
      <span className={`ico ${SPORT_TONE[s]}`}><SportIcon sport={s} weight="duotone" /></span><b>{sportDef(s).label}</b>
    </button>
  );
  if (!showAll) {
    return (
      <>
        <div className="sport-grid">{mine.map(tile)}</div>
        {onShowAll && <button type="button" className="btn ghost sm" onClick={onShowAll}>Altri sport…</button>}
      </>
    );
  }
  const groups = [...new Set(SPORTS.map((s) => s.group))] as SportGroup[];
  return (
    <>
      {groups.map((g) => {
        const list = SPORTS.filter((s) => s.group === g && (includeGym || s.id !== 'gym'));
        if (!list.length) return null;
        return (
          <div key={g} className="col" style={{ gap: 8 }}>
            <span className="eyebrow">{GROUP_LABEL[g]}</span>
            <div className="sport-grid">{list.map((s) => tile(s.id))}</div>
          </div>
        );
      })}
    </>
  );
}
