import type { User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { forgetUser, prepareForUser, syncOnce } from './engine';
import { cloudEnabled, deleteRemoteData, redirectUrl, supabase, supabaseRemote } from './supabase';
import { KEYS, kv, onDirtyChange, pendingCount } from './tracker';

export type SyncStatus = 'off' | 'signedout' | 'idle' | 'syncing' | 'offline' | 'error';

interface SyncCtx {
  enabled: boolean;
  user: User | null;
  /** true finché non si sa se c'è una sessione salvata. */
  loading: boolean;
  status: SyncStatus;
  error?: string;
  lastSync?: number;
  pending: number;
  /** true durante il primo download dopo l'accesso. */
  initialSync: boolean;
  syncNow: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  signOut: (opts?: { force?: boolean }) => Promise<boolean>;
  deleteCloudData: () => Promise<void>;
}

const Ctx = createContext<SyncCtx | null>(null);
export const useSync = () => useContext(Ctx)!;

const DEBOUNCE_MS = 2500;
const POLL_MS = 60_000;

export function SyncProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(cloudEnabled);
  const [status, setStatus] = useState<SyncStatus>(cloudEnabled ? 'signedout' : 'off');
  const [error, setError] = useState<string>();
  const [lastSync, setLastSync] = useState<number | undefined>(() => Number(kv.get(KEYS.last)) || undefined);
  const [pending, setPending] = useState(pendingCount);
  const [initialSync, setInitialSync] = useState(false);
  const [readyUser, setReadyUser] = useState<string | null>(null);

  const running = useRef(false);
  const again = useRef(false);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  // --- sessione --------------------------------------------------------------------------------
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    // Nessuna chiamata a Supabase dentro questo callback (lo sconsiglia la documentazione): solo stato.
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  // --- un giro di sincronizzazione (mai due in parallelo) --------------------------------------
  const run = useCallback(async () => {
    const u = userRef.current;
    if (!supabase || !u || readyUserRef.current !== u.id) return;
    if (running.current) { again.current = true; return; }
    if (!navigator.onLine) { setStatus('offline'); return; }
    running.current = true;
    setStatus('syncing');
    try {
      do {
        again.current = false;
        await syncOnce(supabaseRemote(supabase));
      } while (again.current);
      setError(undefined);
      setStatus('idle');
      setLastSync(Date.now());
    } catch (e) {
      setError((e as Error).message);
      setStatus(navigator.onLine ? 'error' : 'offline');
    } finally {
      running.current = false;
      setPending(pendingCount());
    }
  }, []);
  const readyUserRef = useRef<string | null>(null);
  readyUserRef.current = readyUser;

  // --- accesso / cambio utente -----------------------------------------------------------------
  useEffect(() => {
    if (!user) { setReadyUser(null); if (cloudEnabled) setStatus('signedout'); return; }
    if (readyUser === user.id) return;
    let cancelled = false;
    void (async () => {
      setInitialSync(true);
      await prepareForUser(user.id);
      if (cancelled) return;
      readyUserRef.current = user.id;
      setReadyUser(user.id);
      await run();
      setInitialSync(false);
    })();
    return () => { cancelled = true; };
  }, [user, readyUser, run]);

  // --- inneschi: modifiche locali, rete, ritorno in primo piano, intervallo ----------------------
  useEffect(() => {
    if (!readyUser) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const offDirty = onDirtyChange(() => {
      setPending(pendingCount());
      clearTimeout(timer);
      timer = setTimeout(() => void run(), DEBOUNCE_MS);
    });
    const onOnline = () => void run();
    const onOffline = () => setStatus('offline');
    const onVisible = () => { if (document.visibilityState === 'visible') void run(); };
    const poll = setInterval(() => { if (document.visibilityState === 'visible') void run(); }, POLL_MS);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      offDirty();
      clearTimeout(timer);
      clearInterval(poll);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [readyUser, run]);

  // --- azioni ----------------------------------------------------------------------------------
  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return;
    const { error: e } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl() } });
    if (e) throw new Error(e.message);
  }, []);

  const sendEmailCode = useCallback(async (email: string) => {
    if (!supabase) return;
    const { error: e } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (e) throw new Error(e.message);
  }, []);

  const verifyEmailCode = useCallback(async (email: string, code: string) => {
    if (!supabase) return;
    const { error: e } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    if (e) throw new Error(e.message);
  }, []);

  /** Invia le ultime modifiche, esce e toglie i dati dal dispositivo. Ritorna false se restano modifiche non inviate. */
  const signOut = useCallback(async (opts?: { force?: boolean }) => {
    if (!supabase) return true;
    await run();
    if (pendingCount() > 0 && !opts?.force) return false;
    await supabase.auth.signOut({ scope: 'local' });
    await forgetUser();
    setLastSync(undefined);
    setPending(0);
    return true;
  }, [run]);

  const deleteCloudData = useCallback(async () => {
    const u = userRef.current;
    if (!supabase || !u) return;
    await deleteRemoteData(supabase, u.id);
    kv.del(KEYS.cursor);
  }, []);

  const value = useMemo<SyncCtx>(() => ({
    enabled: cloudEnabled, user, loading, status, error, lastSync, pending, initialSync,
    syncNow: run, signInWithGoogle, sendEmailCode, verifyEmailCode, signOut, deleteCloudData,
  }), [user, loading, status, error, lastSync, pending, initialSync, run, signInWithGoogle, sendEmailCode, verifyEmailCode, signOut, deleteCloudData]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
