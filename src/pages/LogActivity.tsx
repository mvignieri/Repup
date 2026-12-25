import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ActivityFields, PlaceSelect, RpePicker, SportGrid } from '../components/ActivityFields';
import { TopBar, UnitInput, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { FieldValue, Session, SportId } from '../db/types';
import { todayISO } from '../lib/format';
import { activityTitle, SPORT_BY_ID } from '../lib/sports';

/**
 * Registrazione a posteriori: per chi non usa l'app durante l'allenamento (partita, allenamento al campo,
 * nuotata). Bastano sport, data, durata e fatica; i campi dello sport sono facoltativi.
 */
export default function LogActivity() {
  const nav = useNavigate();
  const toast = useToast();
  const [q] = useSearchParams();
  const qs = q.get('sport') as SportId | null;
  const [sport, setSport] = useState<SportId | undefined>(qs && SPORT_BY_ID.has(qs) ? qs : undefined);
  const [all, setAll] = useState(false);
  const [date, setDate] = useState(q.get('date') ?? todayISO());
  const [time, setTime] = useState(() => {
    const d = new Date(Date.now() - 60 * 60000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [minutes, setMinutes] = useState<number | undefined>(Number(q.get('min')) || 60);
  const [rpe, setRpe] = useState<number>();
  const [placeId, setPlaceId] = useState<string | undefined>(q.get('place') ?? undefined);
  const [fields, setFields] = useState<Record<string, FieldValue>>({});
  const [name, setName] = useState('');
  const [note, setNote] = useState('');

  const save = async () => {
    if (!sport) return toast('Scegli lo sport');
    if (!minutes) return toast('Indica la durata');
    const start = new Date(`${date}T${time || '12:00'}:00`).getTime();
    const durationSec = Math.round(minutes * 60);
    const t = now();
    const title = name.trim() || activityTitle(sport, fields);
    const s: Session = {
      id: uid(),
      name: title,
      gymId: placeId,
      sport,
      logged: true,
      startedAt: start,
      endedAt: start + durationSec * 1000,
      rpe,
      note: note.trim() || undefined,
      // la palestra registrata a posteriori non ha serie: resta un allenamento con durata e fatica
      exercises: sport === 'gym' ? [] : [{ uid: uid(), exerciseId: `activity:${sport}`, tracking: 'duration', restSec: 0, sets: [], activity: { sport, fields, durationSec, done: true } }],
      createdAt: t,
      updatedAt: t,
    };
    await db.sessions.add(s);
    toast(`${title} registrato`);
    nav(`/history/${s.id}`, { replace: true });
  };

  return (
    <div className="page">
      <TopBar title="Registra allenamento" back right={<button className="btn primary sm" disabled={!sport || !minutes} onClick={save}>Salva</button>} />

      <div className="card">
        <h3>Sport</h3>
        <SportGrid value={sport} onPick={(s) => { setSport(s); setFields({}); }} showAll={all} onShowAll={() => setAll(true)} />
      </div>

      <div className="card">
        <div className="grid2">
          <label className="field">Data<input className="input" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="field">Ora di inizio<input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <label className="field">Durata<UnitInput unit="min" value={minutes} onChange={setMinutes} placeholder="60" /></label>
        <RpePicker value={rpe} onChange={setRpe} />
        <PlaceSelect value={placeId} onChange={setPlaceId} />
      </div>

      {sport && sport !== 'gym' && SPORT_BY_ID.get(sport)!.fields.length > 0 && (
        <div className="card">
          <h3>Dettagli</h3>
          <ActivityFields sport={sport} fields={fields} durationSec={minutes ? minutes * 60 : undefined} onChange={setFields} />
        </div>
      )}

      <div className="card">
        <label className="field">Titolo (facoltativo)<input className="input" value={name} placeholder={sport ? activityTitle(sport, fields) : 'Es. Allenamento squadra'} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field">Note<textarea className="input" value={note} placeholder="Come è andata, sensazioni, dolori…" onChange={(e) => setNote(e.target.value)} /></label>
      </div>

      <button className="btn primary block lg" disabled={!sport || !minutes} onClick={save}>Salva allenamento</button>
    </div>
  );
}
