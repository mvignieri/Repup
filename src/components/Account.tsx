import { useState } from 'react';
import { useSync } from '../sync/SyncProvider';
import { ICloud, IOffline, ISync, IWarning } from './icons';
import { useToast } from './ui';

/** Accesso con Google o, in alternativa, con un codice a 6 cifre ricevuto via email. */
export function LoginPanel({ compact }: { compact?: boolean }) {
  const { signInWithGoogle, sendEmailCode, verifyEmailCode } = useSync();
  const toast = useToast();
  const [mode, setMode] = useState<'choose' | 'email' | 'code'>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const act = async (fn: () => Promise<void>, next?: typeof mode) => {
    setBusy(true);
    try {
      await fn();
      if (next) setMode(next);
    } catch (e) {
      toast(`Accesso non riuscito: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'email' || mode === 'code') {
    return (
      <div className="col" style={{ gap: 10 }}>
        <label className="field">Email
          <input className="input" type="email" inputMode="email" autoComplete="email" value={email} disabled={mode === 'code'}
            onChange={(e) => setEmail(e.target.value)} placeholder="nome@esempio.it" />
        </label>
        {mode === 'email' && (
          <button className="btn primary" disabled={busy || !/^\S+@\S+\.\S+$/.test(email)} onClick={() => act(() => sendEmailCode(email.trim()), 'code')}>
            Inviami il codice
          </button>
        )}
        {mode === 'code' && (
          <>
            <p className="small muted">Ti abbiamo inviato un'email con un codice. Inseriscilo qui (controlla anche lo spam).</p>
            <label className="field">Codice
              <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" autoFocus />
            </label>
            <button className="btn primary" disabled={busy || code.length < 6} onClick={() => act(() => verifyEmailCode(email.trim(), code))}>Accedi</button>
          </>
        )}
        <button className="btn ghost sm" onClick={() => { setMode('choose'); setCode(''); }}>Indietro</button>
      </div>
    );
  }

  return (
    <div className="col" style={{ gap: 10 }}>
      <button className={`btn ${compact ? '' : 'lg'} google`} disabled={busy} onClick={() => act(signInWithGoogle)}>
        <GoogleG /> Accedi con Google
      </button>
      <button className="btn ghost sm" disabled={busy} onClick={() => setMode('email')}>Accedi con un codice via email</button>
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

const STATUS_LABEL: Record<string, string> = {
  idle: 'Sincronizzato',
  syncing: 'Sincronizzazione in corso…',
  offline: 'Offline: le modifiche partiranno appena torni online',
  error: 'Errore di sincronizzazione',
};

/** Scheda "Account" della pagina Profilo. */
export function AccountCard() {
  const s = useSync();
  const toast = useToast();
  if (!s.enabled) {
    return import.meta.env.DEV ? (
      <div className="card tight">
        <h3>Account</h3>
        <p className="xsmall muted">Sincronizzazione non configurata: imposta VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY in .env.local (vedi docs/SUPABASE.md).</p>
      </div>
    ) : null;
  }
  if (s.loading) return null;

  if (!s.user) {
    return (
      <div className="card">
        <h3>Account</h3>
        <p className="small muted">Accedi per salvare i tuoi dati online e ritrovarli su qualsiasi dispositivo. I dati già presenti qui verranno associati al tuo account.</p>
        <LoginPanel compact />
      </div>
    );
  }

  const meta = s.user.user_metadata as { full_name?: string; avatar_url?: string };
  const last = s.lastSync ? new Date(s.lastSync).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'mai';

  const signOut = async () => {
    if (!(await s.signOut())) {
      if (!window.confirm(`Ci sono ${s.pending} modifiche non ancora salvate online (sei offline?). Se esci adesso andranno perse. Uscire comunque?`)) return;
      await s.signOut({ force: true });
    }
    toast('Disconnesso: i dati restano nel tuo account');
  };

  return (
    <div className="card">
      <div className="row">
        {meta.avatar_url
          ? <img src={meta.avatar_url} alt="" width={40} height={40} style={{ borderRadius: 20 }} referrerPolicy="no-referrer" />
          : <div className="thumb placeholder" style={{ width: 40, height: 40, borderRadius: 20 }}><ICloud weight="duotone" /></div>}
        <div className="grow" style={{ minWidth: 0 }}>
          <b>{meta.full_name ?? 'Account'}</b><br />
          <span className="xsmall muted" style={{ overflowWrap: 'anywhere' }}>{s.user.email}</span>
        </div>
      </div>
      <p className={`small ${s.status === 'error' ? 'danger-text' : 'muted'}`}>
        {s.status === 'idle' ? <ICloud className="accent-text" /> : s.status === 'syncing' ? <ISync className="spin" /> : s.status === 'offline' ? <IOffline /> : <IWarning className="danger-text" />} {STATUS_LABEL[s.status] ?? ''}
        {s.status === 'error' && s.error ? `: ${s.error}` : ''}
        <br /><span className="xsmall faint">Ultima sincronizzazione: {last}{s.pending ? ` · ${s.pending} modifiche in attesa` : ''}</span>
      </p>
      <div className="row">
        <button className="btn grow" disabled={s.status === 'syncing'} onClick={() => void s.syncNow()}>Sincronizza ora</button>
        <button className="btn grow" onClick={signOut}>Esci</button>
      </div>
    </div>
  );
}
