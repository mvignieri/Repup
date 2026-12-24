#!/usr/bin/env node
/**
 * Importa il database degli esercizi da due fonti aperte e genera src/data/exercises.json
 *
 *  1. free-exercise-db (https://github.com/yuhonas/free-exercise-db) – public domain (Unlicense)
 *     Base principale: ~900 esercizi con immagini, muscoli, attrezzatura, istruzioni.
 *  2. wger (https://wger.de) – CC-BY-SA 4.0
 *     Usato per: nomi/descrizioni in italiano + esercizi mancanti nella base.
 *
 * Uso:  npm run import:exercises            (usa la cache locale se presente)
 *       npm run import:exercises -- --fresh (riscarica tutto)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { IT_NAMES } from './it-names.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'scripts', '.cache');
const OUT = path.join(ROOT, 'src', 'data', 'exercises.json');
const FRESH = process.argv.includes('--fresh');

const FEDB_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const WGER_URL = 'https://wger.de/api/v2/exerciseinfo/?format=json&limit=200';
const LANG_EN = 2;
const LANG_IT = 13;

// ---------------------------------------------------------------- download con cache
async function cached(name, loader) {
  const file = path.join(CACHE, name);
  if (!FRESH) {
    try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { /* non in cache */ }
  }
  const data = await loader();
  await fs.mkdir(CACHE, { recursive: true });
  await fs.writeFile(file, JSON.stringify(data));
  return data;
}

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'gym-pwa-exercise-import/1.0', Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} – ${url}`);
  return res.json();
}

async function loadWger() {
  const all = [];
  let url = WGER_URL;
  while (url) {
    process.stdout.write(`  wger: ${all.length} esercizi...\r`);
    const page = await getJson(url);
    all.push(...page.results);
    url = page.next;
    await new Promise((r) => setTimeout(r, 300)); // gentilezza verso l'API
  }
  process.stdout.write('\n');
  return all;
}

// ---------------------------------------------------------------- matching dei nomi
const STOP = new Set(['with', 'on', 'the', 'a', 'an', 'using', 'to', 'and', 'of', 'in', 'for', 'at', 'version']);
const SYN = { dumbbells: 'dumbbell', db: 'dumbbell', bb: 'barbell', curls: 'curl', crunches: 'crunch', ups: 'up', sz: 'ez', 'e-z': 'ez', kb: 'kettlebell', kettlebells: 'kettlebell', presses: 'press', rows: 'row', rowing: 'row', raises: 'raise', extensions: 'extension', flyes: 'fly', flys: 'fly', flye: 'fly', lunges: 'lunge', squats: 'squat', deadlifts: 'deadlift', dips: 'dip', biceps: 'bicep', triceps: 'tricep' };

function tokens(name) {
  const s = name.toLowerCase()
    .replace(/benchpress/g, 'bench press')
    .replace(/(push|pull|chin|sit|step)-?ups?\b/g, '$1 up')
    .replace(/[^a-z0-9]+/g, ' ');
  const out = new Set();
  for (let t of s.split(' ')) {
    if (!t || STOP.has(t)) continue;
    t = SYN[t] ?? t;
    if (t.length > 4 && t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1);
    out.add(t);
  }
  return out;
}

function similarity(a, b) {
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter || 1);
}

const stripHtml = (html) => html
  .replace(/<\/(p|li|div)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .split('\n').map((l) => l.trim()).filter(Boolean);

// ---------------------------------------------------------------- tipo di tracciamento
/** weight_reps = serie×ripetizioni×peso · reps = solo ripetizioni · duration = a tempo */
function trackingFor({ category, equipment, force }) {
  if (category === 'stretching' || category === 'cardio') return 'duration';
  if (force === 'static') return 'duration';
  if (['body only', 'bands', 'foam roll', 'exercise ball', 'other', null, undefined].includes(equipment)) return 'reps';
  return 'weight_reps';
}

// ---------------------------------------------------------------- mappature wger -> vocabolario free-exercise-db
const WGER_MUSCLE = {
  'Anterior deltoid': 'shoulders', 'Biceps brachii': 'biceps', 'Biceps femoris': 'hamstrings', Brachialis: 'biceps',
  Gastrocnemius: 'calves', Soleus: 'calves', 'Gluteus maximus': 'glutes', 'Latissimus dorsi': 'lats',
  'Obliquus externus abdominis': 'abdominals', 'Rectus abdominis': 'abdominals', 'Pectoralis major': 'chest',
  'Serratus anterior': 'chest', 'Quadriceps femoris': 'quadriceps', Trapezius: 'traps', 'Triceps brachii': 'triceps',
};
const WGER_EQUIP = {
  Barbell: 'barbell', 'Cable machine': 'cable', Dumbbell: 'dumbbell', Kettlebell: 'kettlebells',
  'Resistance band': 'bands', 'SZ-Bar': 'e-z curl bar', 'Swiss Ball': 'exercise ball',
  'none (bodyweight exercise)': 'body only', 'Pull-up bar': 'body only', 'Gym mat': 'body only',
};
const WGER_CAT_MUSCLE = { Abs: 'abdominals', Arms: 'biceps', Back: 'lats', Calves: 'calves', Chest: 'chest', Legs: 'quadriceps', Shoulders: 'shoulders' };

const uniq = (arr) => [...new Set(arr.filter(Boolean))];

// ---------------------------------------------------------------- main
async function main() {
  console.log('Scarico free-exercise-db...');
  const fedb = await cached('fedb.json', () => getJson(FEDB_URL));
  console.log(`  ${fedb.length} esercizi`);
  console.log('Scarico wger...');
  const wger = await cached('wger.json', loadWger);
  console.log(`  ${wger.length} esercizi`);

  const base = fedb.map((e) => ({
    id: e.id,
    name: e.name.trim(),
    category: e.category,
    equipment: e.equipment ?? 'body only',
    level: e.level,
    force: e.force ?? undefined,
    mechanic: e.mechanic ?? undefined,
    primary: e.primaryMuscles,
    secondary: e.secondaryMuscles,
    instructions: e.instructions,
    images: e.images,
    tracking: trackingFor(e),
    source: 'fedb',
    _tok: tokens(e.name),
  }));

  // 1) dizionario curato (ha la precedenza su tutto)
  const byName = new Map(base.map((e) => [e.name.toLowerCase(), e]));
  const missingCurated = [];
  for (const [en, it] of Object.entries(IT_NAMES)) {
    const ex = byName.get(en.toLowerCase());
    if (ex) ex.nameIt = it; else missingCurated.push(en);
  }
  if (missingCurated.length) console.warn('  ! nomi curati non trovati:', missingCurated.join(', '));

  // 2) wger: arricchimento IT + esercizi extra
  let enriched = 0;
  const extras = [];
  for (const w of wger) {
    const en = w.translations.find((t) => t.language === LANG_EN);
    if (!en || !en.name?.trim()) continue;
    const it = w.translations.find((t) => t.language === LANG_IT);
    const tok = tokens(en.name);
    if (!tok.size) continue;

    let best = null, bestScore = 0;
    for (const b of base) {
      const s = similarity(tok, b._tok);
      if (s > bestScore) { bestScore = s; best = b; }
    }

    if (bestScore >= 0.75) {
      if (it && !best.nameIt) { best.nameIt = it.name.trim(); enriched++; }
      if (it && !best.instructionsIt) {
        const d = stripHtml(it.description || '');
        if (d.length) best.instructionsIt = d;
      }
      continue;
    }
    if (bestScore >= 0.5) continue; // troppo simile: probabile duplicato, lo scartiamo

    const images = w.images.sort((a, b) => Number(b.is_main) - Number(a.is_main)).map((i) => i.image);
    if (!images.length && !it) continue; // esercizi wger senza immagine né IT: spesso incompleti

    const equipment = w.equipment.map((q) => WGER_EQUIP[q.name]).find(Boolean) ?? 'body only';
    const category = w.category.name === 'Cardio' ? 'cardio' : 'strength';
    const primary = uniq(w.muscles.map((m) => WGER_MUSCLE[m.name]));
    if (!primary.length && WGER_CAT_MUSCLE[w.category.name]) primary.push(WGER_CAT_MUSCLE[w.category.name]);
    const secondary = uniq(w.muscles_secondary.map((m) => WGER_MUSCLE[m.name])).filter((m) => !primary.includes(m));
    const ex = {
      id: `wger-${w.id}`,
      name: en.name.trim(),
      nameIt: it?.name.trim(),
      category,
      equipment,
      level: 'intermediate',
      primary,
      secondary,
      instructions: stripHtml(en.description || ''),
      instructionsIt: it ? stripHtml(it.description || '') : undefined,
      images,
      tracking: trackingFor({ category, equipment }),
      source: 'wger',
      license: `CC-BY-SA 4.0${en.license_author ? ` – ${en.license_author}` : ''}`,
      _tok: tok,
    };
    // evita duplicati tra gli stessi extra wger
    if (extras.some((x) => similarity(x._tok, tok) >= 0.75)) continue;
    extras.push(ex);
  }

  const all = [...base, ...extras]
    .map(({ _tok, ...e }) => {
      if (!e.instructionsIt?.length) delete e.instructionsIt;
      if (!e.nameIt) delete e.nameIt;
      for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];
      return e;
    })
    .sort((a, b) => (a.nameIt ?? a.name).localeCompare(b.nameIt ?? b.name, 'it'));

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(all));
  const withIt = all.filter((e) => e.nameIt).length;
  console.log(`\nFatto: ${all.length} esercizi (${base.length} free-exercise-db + ${extras.length} wger)`);
  console.log(`  nomi italiani: ${withIt} (di cui ${enriched} da wger)`);
  console.log(`  -> ${path.relative(ROOT, OUT)} (${((await fs.stat(OUT)).size / 1024).toFixed(0)} KB)`);
}

main().catch((err) => { console.error(err); process.exit(1); });
