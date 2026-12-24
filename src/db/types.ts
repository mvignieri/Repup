// Modello dati dell'app. Tutti gli id sono UUID e ogni entità ha createdAt/updatedAt:
// questo rende possibile in futuro una sincronizzazione/condivisione senza migrazioni.

export type Tracking = 'weight_reps' | 'reps' | 'duration';

export interface Exercise {
  id: string;
  name: string;
  nameIt?: string;
  category: string;
  equipment: string;
  level: string;
  force?: string;
  mechanic?: string;
  primary: string[];
  secondary: string[];
  instructions: string[];
  instructionsIt?: string[];
  images: string[];
  tracking: Tracking;
  source: 'fedb' | 'wger' | 'custom';
  license?: string;
}

export interface CustomExercise extends Exercise {
  source: 'custom';
  createdAt: number;
  updatedAt: number;
}

export type Sex = 'm' | 'f' | 'x';
export type Goal = 'forza' | 'ipertrofia' | 'dimagrimento' | 'resistenza' | 'salute';
export type Experience = 'principiante' | 'intermedio' | 'avanzato';

export interface Profile {
  id: 'me';
  name: string;
  sex: Sex;
  birthDate?: string; // YYYY-MM-DD
  heightCm?: number;
  goal: Goal;
  experience: Experience;
  defaultRestSec: number;
  weightStep: number; // incremento suggerito dalla progressione (kg)
  sound: boolean;
  voice: boolean;
  createdAt: number;
  updatedAt: number;
}

/** 1 = lunedì ... 7 = domenica (ISO) */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface ScheduleEntry {
  weekday: Weekday;
  kind: 'workout' | 'run';
  refId: string; // id del Workout o del RunPreset
}

export interface Gym {
  id: string;
  name: string;
  location?: string;
  equipment: string[]; // valori di Exercise.equipment disponibili in questa palestra
  schedule: ScheduleEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface PlannedSet {
  reps?: number;
  weight?: number;
  durationSec?: number;
  warmup?: boolean;
}

/**
 * Blocco di corsa dentro una scheda (fartlek o corsa continua).
 * Contiene una copia del preset, così la scheda resta valida anche se il preset viene modificato o eliminato
 * (all'avvio si usa la versione aggiornata del preset, se esiste ancora).
 */
export interface RunBlock {
  presetId: string;
  preset: RunPreset;
  runId?: string; // solo nella sessione: la corsa svolta
}

export interface WorkoutExercise {
  uid: string;
  exerciseId: string; // per i blocchi di corsa: "run:<presetId>"
  tracking: Tracking;
  restSec: number;
  sets: PlannedSet[]; // vuoto per i blocchi di corsa
  note?: string;
  run?: RunBlock;
}

export interface Workout {
  id: string;
  name: string;
  description?: string;
  exercises: WorkoutExercise[];
  sharedFrom?: string; // nome di chi l'ha condiviso, se importato
  createdAt: number;
  updatedAt: number;
}

export interface SetLog extends PlannedSet {
  done: boolean;
  doneAt?: number;
  target?: PlannedSet;
}

export interface SessionExercise {
  uid: string;
  exerciseId: string;
  tracking: Tracking;
  restSec: number;
  sets: SetLog[];
  note?: string;
  run?: RunBlock;
}

/** Cambio attrezzo in corso: dall'ultima serie di un esercizio all'inizio del successivo. */
export interface TransitionState {
  startedAt: number;
  fromUid: string;
  toUid: string;
  label: string;
}

export interface TransitionLog {
  fromUid: string;
  toUid: string;
  sec: number;
}

export interface RestState {
  endsAt: number; // timestamp ms
  durationSec: number;
  label: string;
}

export interface Session {
  id: string;
  name: string;
  workoutId?: string;
  gymId?: string;
  startedAt: number; // con pending: momento di creazione; diventa l'inizio vero quando si preme «Inizia»
  endedAt?: number; // undefined = in corso
  /** Preparato ma non ancora iniziato (allenamento libero): si scelgono gli esercizi, la durata non corre. */
  pending?: boolean;
  exercises: SessionExercise[];
  rest?: RestState;
  transition?: TransitionState;
  transitions?: TransitionLog[];
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PhaseRange {
  minSec: number;
  maxSec: number;
  speedMin?: number; // km/h, solo tapis roulant
  speedMax?: number;
}

export type RunMode = 'free' | 'treadmill';
export type RunType = 'fartlek' | 'steady';

export interface RunPreset {
  id: string;
  name: string;
  type?: RunType; // assente = fartlek (preset creati prima della corsa continua)
  mode: RunMode;
  steadySpeed?: number; // km/h, corsa continua sul tapis roulant
  totalMin: number;
  warmupMin: number;
  cooldownMin: number;
  slow: PhaseRange;
  fast: PhaseRange;
  speedStep: number; // arrotondamento velocità (0.5 km/h di default)
  createdAt: number;
  updatedAt: number;
}

export type PhaseKind = 'warmup' | 'slow' | 'fast' | 'cooldown' | 'steady';

export interface RunPhase {
  kind: PhaseKind;
  durationSec: number;
  speed?: number;
}

export interface RunSession {
  id: string;
  name: string;
  mode: RunMode;
  presetId?: string;
  gymId?: string;
  sessionId?: string; // se fa parte di un allenamento (blocco di corsa in una scheda)
  blockUid?: string;
  phases: RunPhase[];
  plannedSec: number;
  startedAt: number;
  pausedAt?: number;
  pausedMs: number;
  endedAt?: number;
  completed: boolean;
  elapsedSec?: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BodyWeight {
  id: string;
  date: string; // YYYY-MM-DD
  kg: number;
  bodyFat?: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Note {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  createdAt: number;
  updatedAt: number;
}
