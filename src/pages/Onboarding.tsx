import { useEffect, useState } from 'react';
import { LoginPanel } from '../components/Account';
import { NumInput, Segmented } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { Experience, Goal, Sex, SportId } from '../db/types';
import { GROUP_LABEL, SPORTS, type SportGroup } from '../lib/sports';
import { SportIcon } from '../components/icons';
import { todayISO } from '../lib/format';
import { EXPERIENCES, GOALS, SEXES } from '../lib/profile';
import { InstallCard } from '../components/InstallCard';
import { useSync } from '../sync/SyncProvider';

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [sex, setSex] = useState<Sex>('m');
  const [birthDate, setBirthDate] = useState('');
  const [heightCm, setHeight] = useState<number>();
  const [weight, setWeight] = useState<number>();
  const [goal, setGoal] = useState<Goal>('ipertrofia');
  const [experience, setExperience] = useState<Experience>('principiante');
  const [sports, setSports] = useState<SportId[]>(['gym']);
  const toggleSport = (s: SportId) => setSports((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  const sync = useSync();
  const googleName = (sync.user?.user_metadata as { full_name?: string } | undefined)?.full_name;

  // Con un account nuovo (nessun profilo nel cloud) propone il nome preso da Google.
  useEffect(() => { if (googleName && !name) setName(googleName.split(' ')[0]); }, [googleName]); // eslint-disable-line react-hooks/exhaustive-deps

  if (sync.user && sync.initialSync) {
    return (
      <div className="app">
        <div className="onboard" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
          <h1>Bentornato!</h1>
          <p className="muted">Sto scaricando i tuoi dati…</p>
        </div>
      </div>
    );
  }

  const finish = async () => {
    const t = now();
    await db.transaction('rw', db.profile, db.weights, async () => {
      await db.profile.put({
        id: 'me', name: name.trim(), sex, birthDate: birthDate || undefined, heightCm, goal, experience,
        defaultRestSec: GOALS.find((g) => g.id === goal)!.rest, weightStep: 2.5, sound: true, voice: true,
        sports: SPORTS.filter((x) => sports.includes(x.id)).map((x) => x.id), plan: [], createdAt: t, updatedAt: t,
      });
      if (weight) await db.weights.add({ id: uid(), date: todayISO(), kg: weight, createdAt: t, updatedAt: t });
    });
  };

  const steps = 4;
  return (
    <div className="app">
      <div className="onboard">
        {step > 0 && <div className="steps">{Array.from({ length: steps }, (_, i) => <div key={i} className={i < step ? 'on' : ''} />)}</div>}

        {step === 0 && (
          <div className="col grow" style={{ justifyContent: 'center', gap: 20 }}>
            <img src="favicon.svg" alt="" className="logo" />
            <h1 style={{ fontSize: '2.2rem' }}>Benvenuto in RepUp</h1>
            <p className="muted">Palestra, corsa, sport di squadra, nuoto, WOD: pianifica la settimana, registra ogni allenamento e guarda il carico crescere. Funziona anche offline{sync.enabled ? ', e con un account ritrovi i tuoi dati su ogni dispositivo' : ': tutto resta sul tuo telefono'}.</p>
            <p className="muted">Ti faccio solo un paio di domande per partire.</p>
            <InstallCard compact firstRun />
            {sync.enabled && !sync.loading && (
              sync.user
                ? <p className="small muted">Accesso effettuato come <b>{sync.user.email}</b>. Completa il profilo: verrà salvato nel tuo account.</p>
                : (
                  <div className="card">
                    <b>Hai già un account?</b>
                    <p className="small muted">Accedi per ritrovare schede, piano e storico. Oppure tocca «Iniziamo» per usare l'app senza account.</p>
                    <LoginPanel compact />
                  </div>
                )
            )}
          </div>
        )}

        {step === 1 && (
          <div className="col grow" style={{ gap: 16 }}>
            <h1>Chi sei?</h1>
            <label className="field">Nome<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Come ti chiami?" autoFocus /></label>
            <div className="field"><span>Sesso</span><Segmented value={sex} options={SEXES} onChange={setSex} /></div>
            <label className="field">Data di nascita (facoltativa)<input className="input" type="date" value={birthDate} max={todayISO()} onChange={(e) => setBirthDate(e.target.value)} /></label>
          </div>
        )}

        {step === 2 && (
          <div className="col grow" style={{ gap: 14 }}>
            <h1>Che sport pratichi?</h1>
            <p className="muted">Scegline quanti vuoi: compariranno nel pulsante ＋, nel Piano e nelle schede, ognuno con i suoi campi (minuti giocati, distanza, vasca…). Puoi cambiarli dal profilo.</p>
            {([...new Set(SPORTS.map((s) => s.group))] as SportGroup[]).map((g) => (
              <div key={g} className="col" style={{ gap: 8 }}>
                <span className="eyebrow">{GROUP_LABEL[g]}</span>
                <div className="chips wrap">
                  {SPORTS.filter((s) => s.group === g).map((s) => {
                    const on = sports.includes(s.id);
                    return <button key={s.id} className={`chip ${on ? 'on' : 'off'}`} aria-pressed={on} onClick={() => toggleSport(s.id)}><SportIcon sport={s.id} weight={on ? 'fill' : 'regular'} /> {s.label}</button>;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="col grow" style={{ gap: 16 }}>
            <h1>Misure</h1>
            <p className="muted">Servono per BMI e grafico del peso. Puoi cambiarle quando vuoi.</p>
            <div className="grid2">
              <label className="field">Altezza (cm)<NumInput value={heightCm} onChange={setHeight} placeholder="175" /></label>
              <label className="field">Peso (kg)<NumInput value={weight} onChange={setWeight} step={0.1} placeholder="70,5" /></label>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="col grow" style={{ gap: 12 }}>
            <h1>Obiettivo</h1>
            {GOALS.map((g) => (
              <button key={g.id} className={`choice ${goal === g.id ? 'on' : ''}`} onClick={() => setGoal(g.id)}>
                <b>{g.label}</b><span className="small muted">{g.desc}</span>
              </button>
            ))}
            <h2 style={{ marginTop: 8 }}>Esperienza</h2>
            <Segmented value={experience} options={EXPERIENCES.map((e) => [e.id, e.label] as [Experience, string])} onChange={setExperience} />
          </div>
        )}

        <div className="row">
          {step > 0 && <button className="btn lg" onClick={() => setStep(step - 1)}>Indietro</button>}
          {step < 4 && <button className="btn primary lg grow" disabled={(step === 1 && !name.trim()) || (step === 2 && !sports.length)} onClick={() => setStep(step + 1)}>{step === 0 ? 'Iniziamo' : 'Avanti'}</button>}
          {step === 4 && <button className="btn primary lg grow" onClick={finish}>Inizia ad allenarti</button>}
        </div>
      </div>
    </div>
  );
}
