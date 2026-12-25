import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, type DayMarks } from '../components/Calendar';
import { LineChart } from '../components/LineChart';
import { confirmAction, Empty, NumInput, ProfileButton, Segmented, Stat, TopBar, useToast } from '../components/ui';
import { db, now, uid } from '../db/db';
import type { Note } from '../db/types';
import { useLocalStorage, useProfile } from '../hooks';
import { itemsSummary } from '../lib/runblock';
import { IChevron, IClose, IHistory, ILog, INote, IRun, IWeight, SPORT_TONE, SportIcon } from '../components/icons';
import { sessionLoad, sessionSport } from '../lib/load';
import { useSearchParams } from 'react-router-dom';
import { bmi, bmiLabel, fmtDate, fmtDuration, fmtNum, isoOf, todayISO } from '../lib/format';

type Tab = 'cal' | 'weight' | 'notes';

function NoteEditor({ date, note, onDone }: { date: string; note?: Note; onDone: () => void }) {
  const [text, setText] = useState(note?.text ?? '');
  const save = async () => {
    const t = now();
    if (!text.trim()) { if (note) await db.notes.delete(note.id); onDone(); return; }
    await db.notes.put({ id: note?.id ?? uid(), date: note?.date ?? date, text: text.trim(), createdAt: note?.createdAt ?? t, updatedAt: t });
    onDone();
  };
  return (
    <div className="col">
      <textarea className="input" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Scrivi una nota: sensazioni, alimentazione, dolori, obiettivi…" />
      <div className="row">
        <button className="btn sm" onClick={onDone}>Annulla</button>
        <button className="btn sm primary" onClick={save}>Salva nota</button>
      </div>
    </div>
  );
}

function NoteCard({ n, showDate }: { n: Note; showDate?: boolean }) {
  const [edit, setEdit] = useState(false);
  if (edit) return <NoteEditor date={n.date} note={n} onDone={() => setEdit(false)} />;
  return (
    <div className="card tight">
      {showDate && <span className="xsmall faint">{fmtDate(n.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</span>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{n.text}</p>
      <div className="row">
        <button className="btn sm ghost" onClick={() => setEdit(true)}>Modifica</button>
        <button className="btn sm ghost" style={{ color: 'var(--danger)' }} onClick={() => confirmAction('Eliminare la nota?') && db.notes.delete(n.id)}>Elimina</button>
      </div>
    </div>
  );
}

export default function Journal() {
  const [stored, setTab] = useLocalStorage<Tab>('journalTab', 'cal');
  const [params] = useSearchParams();
  const tab = (params.get('tab') as Tab | null) ?? stored;
  const [month, setMonth] = useState(new Date());
  const [day, setDay] = useState(todayISO());
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [newKg, setNewKg] = useState<number>();
  const [newDate, setNewDate] = useState(todayISO());
  const profile = useProfile();
  const toast = useToast();

  const sessions = useLiveQuery(() => db.sessions.toArray(), []);
  const runs = useLiveQuery(() => db.runs.toArray(), []);
  const notes = useLiveQuery(() => db.notes.orderBy('date').reverse().toArray(), []);
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []);

  const marks = useMemo(() => {
    const m: Record<string, DayMarks> = {};
    const mark = (iso: string, k: keyof DayMarks) => { (m[iso] ??= {})[k] = true; };
    sessions?.forEach((s) => s.endedAt && mark(isoOf(s.startedAt), 'w'));
    runs?.forEach((r) => r.endedAt && mark(isoOf(r.startedAt), 'r'));
    notes?.forEach((n) => mark(n.date, 'n'));
    weights?.forEach((w) => mark(w.date, 'b'));
    return m;
  }, [sessions, runs, notes, weights]);

  const daySessions = sessions?.filter((s) => s.endedAt && isoOf(s.startedAt) === day) ?? [];
  const dayRuns = runs?.filter((r) => r.endedAt && !r.sessionId && isoOf(r.startedAt) === day) ?? [];
  const dayNotes = notes?.filter((n) => n.date === day) ?? [];
  const dayWeight = weights?.find((w) => w.date === day);

  const saveWeight = async (date: string, kg?: number) => {
    if (!kg) return;
    const t = now();
    const existing = await db.weights.where('date').equals(date).first();
    await db.weights.put({ id: existing?.id ?? uid(), date, kg, createdAt: existing?.createdAt ?? t, updatedAt: t });
    toast(`Peso salvato: ${fmtNum(kg)} kg`);
  };

  const latest = weights?.[weights.length - 1];
  const monthAgo = weights?.filter((w) => w.date <= todayISO(new Date(Date.now() - 30 * 864e5))).pop();
  const b = bmi(latest?.kg, profile?.heightCm);
  const filteredNotes = notes?.filter((n) => !q || n.text.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="page">
      <TopBar title="Diario" right={<ProfileButton name={profile?.name} />} />
      <Segmented<Tab> value={tab} options={[['cal', 'Calendario'], ['weight', 'Peso'], ['notes', 'Note']]} onChange={setTab} />

      {tab === 'cal' && (
        <>
          <Link className="list-item" to="/history"><IHistory className="accent-text" /> <span className="grow">Tutti gli allenamenti</span><IChevron className="chev" /></Link>
          <div className="card"><Calendar month={month} onMonth={setMonth} selected={day} onSelect={(d) => { setDay(d); setAdding(false); }} marks={marks} /></div>
          <div className="section-title"><h2>{fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2></div>
          {daySessions.map((s) => {
            const sp = sessionSport(s);
            const load = sessionLoad(s);
            return (
              <Link key={s.id} to={`/history/${s.id}`} className="card tight" style={{ color: 'inherit' }}>
                <div className="row between"><b><span className={`ico-inline ${SPORT_TONE[sp]}`}><SportIcon sport={sp} weight="duotone" /></span> {s.name}</b><IChevron className="chev faint" /></div>
                <span className="xsmall muted">{fmtDuration(((s.endedAt ?? s.startedAt) - s.startedAt) / 1000)}{s.exercises.length ? ` · ${itemsSummary(s.exercises)}` : ''}{load != null ? ` · carico ${fmtNum(load, 0)}` : ''}</span>
              </Link>
            );
          })}
          {!daySessions.length && !dayRuns.length && day <= todayISO() && (
            <Link className="btn" to={`/log?date=${day}`}><ILog /> Registra un allenamento in questo giorno</Link>
          )}
          {dayRuns.map((r) => (
            <div key={r.id} className="card tight">
              <b><IRun style={{ color: 'var(--fast)' }} /> {r.name}</b>
              <span className="xsmall muted">{fmtDuration(r.elapsedSec ?? 0)} · {r.completed ? 'completata' : 'interrotta'}{r.note ? ` · ${r.note}` : ''}</span>
            </div>
          ))}
          <div className="card tight">
            <div className="row">
              <span className="grow"><IWeight style={{ color: 'var(--slow)' }} /> Peso del giorno</span>
              <div style={{ width: 110 }}><NumInput key={day + (dayWeight?.kg ?? '')} value={dayWeight?.kg} step={0.1} placeholder="kg" onChange={(v) => setNewKg(v)} /></div>
              <button className="btn sm" onClick={() => saveWeight(day, newKg ?? dayWeight?.kg)}>Salva</button>
            </div>
          </div>
          {dayNotes.map((n) => <NoteCard key={n.id} n={n} />)}
          {adding ? <NoteEditor date={day} onDone={() => setAdding(false)} /> : <button className="btn block" onClick={() => setAdding(true)}>+ Aggiungi nota</button>}
        </>
      )}

      {tab === 'weight' && (
        <>
          <div className="card">
            <div className="grid3">
              <Stat value={latest ? `${fmtNum(latest.kg)} kg` : '–'} label="Attuale" />
              <Stat value={latest && monthAgo ? `${latest.kg - monthAgo.kg > 0 ? '+' : ''}${fmtNum(latest.kg - monthAgo.kg)} kg` : '–'} label="30 giorni" />
              <Stat value={b ? fmtNum(b) : '–'} label={b ? `BMI · ${bmiLabel(b)}` : 'BMI'} />
            </div>
            {weights && weights.length >= 2
              ? <LineChart points={weights.map((w) => ({ x: new Date(w.date + 'T12:00:00').getTime(), y: w.kg }))} format={(y) => fmtNum(y)} formatX={(x) => fmtDate(x, { day: 'numeric', month: 'short' })} ariaLabel="Andamento del peso corporeo" />
              : <p className="small muted">Registra almeno due pesate per vedere il grafico.</p>}
            {!profile?.heightCm && <p className="hint">Imposta l'altezza nel profilo per calcolare il BMI.</p>}
          </div>
          <div className="card">
            <h3>Nuova pesata</h3>
            <div className="row">
              <input className="input" type="date" max={todayISO()} value={newDate} onChange={(e) => setNewDate(e.target.value)} style={{ flex: 1.3 }} />
              <div style={{ flex: 1 }}><NumInput value={newKg} step={0.1} placeholder="kg" onChange={setNewKg} /></div>
              <button className="btn primary" disabled={!newKg} onClick={() => { void saveWeight(newDate, newKg); setNewKg(undefined); }}>Salva</button>
            </div>
          </div>
          {!!weights?.length && (
            <div className="list">
              {[...weights].reverse().map((w, i, arr) => {
                const prev = arr[i + 1];
                const d = prev ? w.kg - prev.kg : 0;
                return (
                  <div key={w.id} className="list-item" style={{ cursor: 'default' }}>
                    <span className="grow">{fmtDate(w.date)}</span>
                    {prev && <span className="xsmall" style={{ color: d > 0 ? 'var(--warn)' : d < 0 ? 'var(--ok)' : 'var(--text-3)' }}>{d > 0 ? '▲' : d < 0 ? '▼' : '='} {fmtNum(Math.abs(d))}</span>}
                    <b className="tnum">{fmtNum(w.kg)} kg</b>
                    <button className="icon-btn sm" aria-label="Elimina" onClick={() => confirmAction('Eliminare questa pesata?') && db.weights.delete(w.id)}><IClose /></button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'notes' && (
        <>
          {adding ? <NoteEditor date={todayISO()} onDone={() => setAdding(false)} /> : <button className="btn primary block" onClick={() => setAdding(true)}>+ Nuova nota di oggi</button>}
          <input className="input" type="search" placeholder="Cerca nelle note…" value={q} onChange={(e) => setQ(e.target.value)} />
          {filteredNotes?.length === 0 && <Empty icon={<INote weight="duotone" />} title={q ? 'Nessuna nota trovata' : 'Nessuna nota'}><p className="small">Annota sensazioni, alimentazione, infortuni o obiettivi.</p></Empty>}
          {filteredNotes?.map((n) => <NoteCard key={n.id} n={n} showDate />)}
        </>
      )}
    </div>
  );
}
