// Traduzioni italiane del vocabolario del database esercizi.
export const MUSCLES: Record<string, string> = {
  abdominals: 'Addominali', abductors: 'Abduttori', adductors: 'Adduttori', biceps: 'Bicipiti', calves: 'Polpacci',
  chest: 'Petto', forearms: 'Avambracci', glutes: 'Glutei', hamstrings: 'Femorali', lats: 'Dorsali',
  'lower back': 'Lombari', 'middle back': 'Schiena (centrale)', neck: 'Collo', quadriceps: 'Quadricipiti',
  shoulders: 'Spalle', traps: 'Trapezi', triceps: 'Tricipiti',
};

export const EQUIPMENT: Record<string, string> = {
  'body only': 'Corpo libero', machine: 'Macchina', cable: 'Cavi', barbell: 'Bilanciere', dumbbell: 'Manubri',
  kettlebells: 'Kettlebell', bands: 'Elastici', 'medicine ball': 'Palla medica', 'exercise ball': 'Fitball',
  'e-z curl bar': 'Bilanciere EZ', 'foam roll': 'Foam roller', other: 'Altro',
};

export const CATEGORIES: Record<string, string> = {
  strength: 'Forza', stretching: 'Stretching', plyometrics: 'Pliometria', cardio: 'Cardio',
  strongman: 'Strongman', powerlifting: 'Powerlifting', 'olympic weightlifting': 'Pesistica olimpica',
};

export const LEVELS: Record<string, string> = { beginner: 'Principiante', intermediate: 'Intermedio', expert: 'Esperto' };

export const TRACKING: Record<string, string> = {
  weight_reps: 'Peso × ripetizioni', reps: 'Solo ripetizioni', duration: 'A tempo',
};

export const WEEKDAYS = ['', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const WEEKDAYS_SHORT = ['', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export const tr = (map: Record<string, string>, key?: string) => (key ? map[key] ?? key : '');
