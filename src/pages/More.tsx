import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AccountCard } from '../components/Account';
import { confirmAction, TopBar, useToast } from '../components/ui';
import { db, requestPersistence } from '../db/db';
import { downloadJson, exportBackup, importBackup } from '../db/backup';
import { useProfile } from '../hooks';
import { age, fmtNum, todayISO } from '../lib/format';
import { GOALS } from '../lib/profile';
import { wipeLocal } from '../sync/engine';
import { IChevron, IGym, IHistory, ILibrary, ISettings, SportIcon } from '../components/icons';
import type { SportId } from '../db/types';
import { SPORTS } from '../lib/sports';
import { InstallCard } from '../components/InstallCard';
import { useSync } from '../sync/SyncProvider';

/** Sport praticati: decidono cosa propongono ＋, il Piano e le schede. */
function SportsCard({ sports }: { sports: SportId[] }) {
  const toggle = (s: SportId) => {
    const next = sports.includes(s) ? sports.filter((x) => x !== s) : [...sports, s];
    void db.profile.update('me', { sports: SPORTS.filter((x) => next.includes(x.id)).map((x) => x.id), updatedAt: Date.now() });
  };
  return (
    <div className="card">
      <div className="row between"><h3>I tuoi sport</h3><span className="tag accent">{sports.length}</span></div>
      <p className="small muted">Compaiono nel pulsante ＋, nel Piano e nelle schede. Gli altri restano disponibili da «Altri sport».</p>
      <div className="chips">
        {SPORTS.map((s) => {
          const on = sports.includes(s.id);
          return <button key={s.id} className={`chip ${on ? 'on' : 'off'}`} aria-pressed={on} onClick={() => toggle(s.id)}><SportIcon sport={s.id} weight={on ? 'fill' : 'regular'} /> {s.label}</button>;
        })}
      </div>
    </div>
  );
}

export default function More() {
  const profile = useProfile();
  const toast = useToast();
  const sync = useSync();
  const signedIn = !!sync.user;
  const file = useRef<HTMLInputElement>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const latest = useLiveQuery(() => db.weights.orderBy('date').last(), []);
  const counts = useLiveQuery(async () => ({ s: await db.sessions.count(), r: await db.runs.count() }), []);

  useEffect(() => { void navigator.storage?.persisted?.().then(setPersisted); }, []);

  const doExport = async () => {
    downloadJson(await exportBackup(), `gymlog-backup-${todayISO()}.json`);
    localStorage.setItem('lastBackup', todayISO());
    toast('Backup scaricato');
  };

  const doImport = async (f?: File) => {
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      const replace = confirmAction('Sostituire TUTTI i dati attuali con quelli del backup?\n\nOK = sostituisci · Annulla = unisci ai dati esistenti');
      const n = await importBackup(json, replace ? 'replace' : 'merge');
      toast(`Backup ripristinato (${n} elementi)`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      if (file.current) file.current.value = '';
    }
  };

  const reset = async () => {
    const where = signedIn ? 'da questo dispositivo E dal tuo account online' : 'da questo dispositivo';
    if (!confirmAction(`Cancellare TUTTI i dati ${where}? Operazione irreversibile: fai prima un backup.`)) return;
    if (!confirmAction('Sei proprio sicuro?')) return;
    try {
      if (signedIn) await sync.deleteCloudData();
      await wipeLocal();
      // Tiene solo la sessione di accesso e il legame account/dispositivo.
      for (const k of Object.keys(localStorage)) if (k !== 'gymlog-auth' && k !== 'sync:user') localStorage.removeItem(k);
    } catch (e) {
      toast(`Cancellazione non riuscita: ${(e as Error).message}`);
    }
  };

  const a = age(profile?.birthDate);
  return (
    <div className="page">
      <TopBar title="Profilo" back />
      {profile && (
        <Link to="/profile/edit" className="card" style={{ color: 'inherit' }}>
          <div className="row">
            <div className="thumb placeholder" style={{ width: 56, height: 56, borderRadius: 28, background: 'var(--accent)', color: 'var(--accent-ink)', fontWeight: 800 }}>
              {profile.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="grow">
              <h2>{profile.name}</h2>
              <span className="small muted">
                {[a != null && `${a} anni`, profile.heightCm && `${profile.heightCm} cm`, latest && `${fmtNum(latest.kg)} kg`].filter(Boolean).join(' · ')}
              </span>
              <br /><span className="xsmall faint">Obiettivo: {GOALS.find((g) => g.id === profile.goal)?.label}</span>
            </div>
            <IChevron className="chev faint" />
          </div>
        </Link>
      )}

      {profile && <SportsCard sports={profile.sports ?? ['gym']} />}

      <div className="list">
        <Link className="list-item" to="/places"><span className="ico lime sm"><IGym weight="duotone" /></span><span className="grow">I miei luoghi</span><IChevron className="chev" /></Link>
        <Link className="list-item" to="/exercises"><span className="ico blue sm"><ILibrary weight="duotone" /></span><span className="grow">Libreria esercizi</span><IChevron className="chev" /></Link>
        <Link className="list-item" to="/history"><span className="ico violet sm"><IHistory weight="duotone" /></span><span className="grow">Storico ({(counts?.s ?? 0) + (counts?.r ?? 0)})</span><IChevron className="chev" /></Link>
        <Link className="list-item" to="/profile/edit"><span className="ico orange sm"><ISettings weight="duotone" /></span><span className="grow">Profilo e preferenze</span><IChevron className="chev" /></Link>
      </div>

      <AccountCard />

      <div className="card">
        <h3>Backup dei dati</h3>
        <p className="small muted">
          {signedIn
            ? 'I dati sono salvati nel tuo account. Puoi comunque scaricare una copia in JSON da tenere da parte.'
            : 'I dati sono salvati solo su questo dispositivo. Accedi con un account oppure scarica un backup periodicamente (ad es. su iCloud Drive) per non perderli se cambi telefono o se il browser li cancella.'}
        </p>
        <p className="xsmall faint">Ultimo backup: {localStorage.getItem('lastBackup') ?? 'mai'} · Archiviazione persistente: {persisted == null ? '…' : persisted ? 'sì' : 'no'}</p>
        {persisted === false && <button className="btn sm" onClick={async () => setPersisted(await requestPersistence())}>Richiedi archiviazione persistente</button>}
        <div className="row">
          <button className="btn primary grow" onClick={doExport}>Esporta backup</button>
          <button className="btn grow" onClick={() => file.current?.click()}>Importa…</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => doImport(e.target.files?.[0])} />
        </div>
      </div>

      <InstallCard />

      <div className="card tight">
        <h3>Crediti</h3>
        <p className="xsmall muted">
          Esercizi: <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">free-exercise-db</a> (pubblico dominio) e{' '}
          <a href="https://wger.de" target="_blank" rel="noreferrer">wger.de</a> (CC-BY-SA 4.0). RepUp v{__APP_VERSION__}.
        </p>
      </div>

      <button className="btn danger block" onClick={reset}>Cancella tutti i dati</button>
    </div>
  );
}
