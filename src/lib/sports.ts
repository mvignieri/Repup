import type { FieldValue, PlaceKind, SportId } from '../db/types';

/**
 * Catalogo degli sport. Ogni sport ha un gruppo (per raggrupparli nei menu), i campi che si compilano
 * a fine allenamento e, se serve, valori calcolati (velocità media, passo).
 * Per aggiungere uno sport basta una voce qui (più l'icona in components/icons.tsx).
 */

export type SportGroup = 'forza' | 'cardio' | 'squadra' | 'racchetta' | 'combattimento' | 'mobilita';

export type FieldDef =
  | { key: string; label: string; type: 'number'; unit?: string; step?: number }
  | { key: string; label: string; type: 'select'; options: string[] }
  | { key: string; label: string; type: 'text'; placeholder?: string };

export interface SportDef {
  id: SportId;
  label: string;
  group: SportGroup;
  /** Come si svolge di solito con l'app aperta. */
  live: 'strength' | 'intervals' | 'wod' | 'activity';
  fields: FieldDef[];
  /** Luogo tipico, per suggerire il tipo quando si crea un luogo. */
  place?: PlaceKind;
}

const TIPO_SQUADRA: FieldDef = { key: 'tipo', label: 'Tipo', type: 'select', options: ['Allenamento', 'Partita', 'Amichevole'] };
const TIPO_RACCHETTA: FieldDef = { key: 'tipo', label: 'Tipo', type: 'select', options: ['Allenamento', 'Partita', 'Lezione'] };

export const SPORTS: SportDef[] = [
  { id: 'gym', label: 'Palestra', group: 'forza', live: 'strength', fields: [], place: 'gym' },
  { id: 'run', label: 'Corsa', group: 'cardio', live: 'intervals', place: 'road', fields: [
    { key: 'km', label: 'Distanza', type: 'number', unit: 'km', step: 0.1 },
    { key: 'dislivello', label: 'Dislivello', type: 'number', unit: 'm', step: 10 },
  ] },
  { id: 'crossfit', label: 'CrossFit', group: 'forza', live: 'wod', place: 'gym', fields: [
    { key: 'wod', label: 'WOD', type: 'text', placeholder: 'Es. Fran 21-15-9' },
    { key: 'risultato', label: 'Risultato', type: 'text', placeholder: 'Es. 6:42 o 8 round + 5' },
  ] },
  { id: 'hyrox', label: 'Hyrox', group: 'forza', live: 'wod', place: 'gym', fields: [
    { key: 'tipo', label: 'Tipo', type: 'select', options: ['Allenamento', 'Simulazione', 'Gara'] },
    { key: 'categoria', label: 'Categoria', type: 'select', options: ['Open', 'Pro', 'Doppio', 'Staffetta'] },
  ] },
  { id: 'football', label: 'Calcio', group: 'squadra', live: 'activity', place: 'field', fields: [
    TIPO_SQUADRA,
    { key: 'minuti', label: 'Minuti giocati', type: 'number', unit: 'min' },
    { key: 'gol', label: 'Gol', type: 'number' },
    { key: 'assist', label: 'Assist', type: 'number' },
    { key: 'risultato', label: 'Risultato', type: 'text', placeholder: 'Es. 2-1' },
  ] },
  { id: 'basketball', label: 'Basket', group: 'squadra', live: 'activity', place: 'court', fields: [
    TIPO_SQUADRA,
    { key: 'minuti', label: 'Minuti giocati', type: 'number', unit: 'min' },
    { key: 'punti', label: 'Punti', type: 'number' },
    { key: 'rimbalzi', label: 'Rimbalzi', type: 'number' },
    { key: 'assist', label: 'Assist', type: 'number' },
  ] },
  { id: 'volleyball', label: 'Pallavolo', group: 'squadra', live: 'activity', place: 'court', fields: [
    TIPO_SQUADRA,
    { key: 'set', label: 'Set giocati', type: 'number' },
    { key: 'risultato', label: 'Risultato', type: 'text', placeholder: 'Es. 3-1' },
  ] },
  { id: 'tennis', label: 'Tennis', group: 'racchetta', live: 'activity', place: 'court', fields: [
    TIPO_RACCHETTA,
    { key: 'formato', label: 'Formato', type: 'select', options: ['Singolo', 'Doppio'] },
    { key: 'punteggio', label: 'Punteggio', type: 'text', placeholder: 'Es. 6-4 3-6 7-5' },
  ] },
  { id: 'padel', label: 'Padel', group: 'racchetta', live: 'activity', place: 'court', fields: [
    TIPO_RACCHETTA,
    { key: 'punteggio', label: 'Punteggio', type: 'text', placeholder: 'Es. 6-3 6-4' },
  ] },
  { id: 'cycling', label: 'Ciclismo', group: 'cardio', live: 'activity', place: 'road', fields: [
    { key: 'tipo', label: 'Tipo', type: 'select', options: ['Strada', 'MTB', 'Gravel', 'Rulli', 'Spinning'] },
    { key: 'km', label: 'Distanza', type: 'number', unit: 'km', step: 0.1 },
    { key: 'dislivello', label: 'Dislivello', type: 'number', unit: 'm', step: 10 },
  ] },
  { id: 'swimming', label: 'Nuoto', group: 'cardio', live: 'activity', place: 'pool', fields: [
    { key: 'vasca', label: 'Vasca', type: 'select', options: ['25 m', '50 m', 'Acque libere'] },
    { key: 'metri', label: 'Distanza', type: 'number', unit: 'm', step: 25 },
    { key: 'stile', label: 'Stile prevalente', type: 'select', options: ['Stile libero', 'Dorso', 'Rana', 'Farfalla', 'Misti'] },
  ] },
  { id: 'martial', label: 'Arti marziali', group: 'combattimento', live: 'activity', place: 'gym', fields: [
    { key: 'disciplina', label: 'Disciplina', type: 'select', options: ['Boxe', 'Kickboxing', 'Muay thai', 'Judo', 'Brazilian jiu-jitsu', 'Karate', 'Taekwondo', 'MMA', 'Altro'] },
    { key: 'tipo', label: 'Tipo', type: 'select', options: ['Tecnica', 'Sparring', 'Gara'] },
    { key: 'round', label: 'Round', type: 'number' },
  ] },
  { id: 'mobility', label: 'Mobilità e yoga', group: 'mobilita', live: 'activity', place: 'home', fields: [
    { key: 'tipo', label: 'Tipo', type: 'select', options: ['Stretching', 'Yoga', 'Pilates', 'Mobilità', 'Fisioterapia'] },
  ] },
  { id: 'walk', label: 'Camminata', group: 'cardio', live: 'activity', place: 'park', fields: [
    { key: 'km', label: 'Distanza', type: 'number', unit: 'km', step: 0.1 },
    { key: 'dislivello', label: 'Dislivello', type: 'number', unit: 'm', step: 10 },
  ] },
  { id: 'other', label: 'Altro', group: 'cardio', live: 'activity', fields: [
    { key: 'attivita', label: 'Attività', type: 'text', placeholder: 'Es. arrampicata, sci, danza' },
  ] },
];

export const SPORT_BY_ID = new Map(SPORTS.map((s) => [s.id, s]));
export const sportDef = (id: SportId): SportDef => SPORT_BY_ID.get(id) ?? SPORT_BY_ID.get('other')!;
export const sportLabel = (id: SportId) => sportDef(id).label;

export const GROUP_LABEL: Record<SportGroup, string> = {
  forza: 'Forza e funzionale',
  cardio: 'Cardio e resistenza',
  squadra: 'Sport di squadra',
  racchetta: 'Sport di racchetta',
  combattimento: 'Sport da combattimento',
  mobilita: 'Mobilità',
};

/** Sport che si registrano come blocco "attività" (cronometro + campi), cioè tutti tranne la palestra a serie. */
export const ACTIVITY_SPORTS = SPORTS.filter((s) => s.id !== 'gym');

/** Etichetta personalizzata: "Altro" mostra il nome scritto dall'utente. */
export function activityTitle(sport: SportId, fields?: Record<string, FieldValue>): string {
  if (sport === 'other' && typeof fields?.attivita === 'string' && fields.attivita.trim()) return fields.attivita.trim();
  if (sport === 'martial' && typeof fields?.disciplina === 'string' && fields.disciplina !== 'Altro') return fields.disciplina;
  return sportLabel(sport);
}

const num = (v: FieldValue | undefined) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(',', '.')) : NaN);

/** Valori calcolati dai campi e dalla durata: velocità media, passo, passo in vasca. */
export function derivedValues(sport: SportId, fields: Record<string, FieldValue> | undefined, durationSec: number | undefined): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (!durationSec || durationSec <= 0) return out;
  const km = num(fields?.km);
  if ((sport === 'cycling' || sport === 'walk' || sport === 'run') && km > 0) {
    const kmh = km / (durationSec / 3600);
    out.push({ label: 'Velocità media', value: `${kmh.toLocaleString('it-IT', { maximumFractionDigits: 1 })} km/h` });
    if (sport !== 'cycling') out.push({ label: 'Passo', value: `${fmtPace(durationSec / km)} /km` });
  }
  const m = num(fields?.metri);
  if (sport === 'swimming' && m > 0) out.push({ label: 'Passo', value: `${fmtPace(durationSec / (m / 100))} /100 m` });
  return out;
}

export function fmtPace(secPerUnit: number): string {
  const s = Math.round(secPerUnit);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Riassunto breve dei campi compilati: "Partita · 2 gol · 1 assist", "12,5 km · 320 m". */
export function fieldsSummary(sport: SportId, fields?: Record<string, FieldValue>): string {
  if (!fields) return '';
  const parts: string[] = [];
  for (const f of sportDef(sport).fields) {
    const v = fields[f.key];
    if (v == null || v === '') continue;
    if (sport === 'other' && f.key === 'attivita') continue;
    if (sport === 'martial' && f.key === 'disciplina') continue;
    if (f.type === 'number') {
      const n = num(v);
      if (!Number.isFinite(n)) continue;
      const nf = n.toLocaleString('it-IT', { maximumFractionDigits: 2 });
      parts.push(f.unit ? `${nf} ${f.unit}` : `${nf} ${f.label.toLowerCase()}`);
    } else {
      parts.push(String(v));
    }
  }
  return parts.join(' · ');
}

export const PLACE_KINDS: { id: PlaceKind; label: string; equipment: boolean }[] = [
  { id: 'gym', label: 'Palestra', equipment: true },
  { id: 'home', label: 'Casa', equipment: true },
  { id: 'park', label: 'Parco', equipment: false },
  { id: 'field', label: 'Campo', equipment: false },
  { id: 'court', label: 'Palazzetto / campo coperto', equipment: false },
  { id: 'pool', label: 'Piscina', equipment: false },
  { id: 'road', label: 'Strada / percorso', equipment: false },
  { id: 'track', label: 'Pista di atletica', equipment: false },
  { id: 'other', label: 'Altro', equipment: false },
];
export const placeKindLabel = (k: PlaceKind | undefined) => PLACE_KINDS.find((p) => p.id === (k ?? 'gym'))?.label ?? 'Altro';
export const placeHasEquipment = (k: PlaceKind | undefined) => PLACE_KINDS.find((p) => p.id === (k ?? 'gym'))?.equipment ?? false;

/** Scala della fatica percepita (Borg CR-10 semplificata), per il carico session-RPE. */
export const RPE_LABELS: Record<number, string> = {
  1: 'Riposo attivo', 2: 'Molto facile', 3: 'Facile', 4: 'Moderato', 5: 'Impegnativo',
  6: 'Impegnativo+', 7: 'Duro', 8: 'Molto duro', 9: 'Quasi al massimo', 10: 'Massimale',
};
