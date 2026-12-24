// Feedback sonoro/vocale. Su iOS l'audio va "sbloccato" con un gesto dell'utente:
// chiamare unlockAudio() nel click di avvio di sessione/corsa.
let ctx: AudioContext | null = null;
export const prefs = { sound: true, voice: true };

export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    // buffer silenzioso: necessario su alcune versioni di Safari
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
    if ('speechSynthesis' in window) speechSynthesis.getVoices();
  } catch { /* audio non disponibile */ }
}

export function beep(freq = 880, durationMs = 150, volume = 0.25) {
  if (!prefs.sound || !ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + durationMs / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + durationMs / 1000 + 0.05);
}

export function vibrate(pattern: number | number[]) {
  try { navigator.vibrate?.(pattern); } catch { /* non supportato (iOS) */ }
}

let itVoice: SpeechSynthesisVoice | undefined;
export function speak(text: string) {
  if (!prefs.voice || !('speechSynthesis' in window)) return;
  itVoice ??= speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('it'));
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'it-IT';
  if (itVoice) u.voice = itVoice;
  u.rate = 1.05;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/** Tre beep corti + uno lungo: segnale di "via". */
export function countdownBeep(secondsLeft: number) {
  if (secondsLeft > 0) beep(660, 120);
  else { beep(990, 450, 0.35); vibrate([200, 100, 200]); }
}
