import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Remote, RemoteRow } from './engine';

/**
 * Client Supabase, creato solo se sono configurate le variabili d'ambiente
 * (VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY in .env.local o nei secret del deploy).
 * Senza configurazione l'app funziona come prima, solo in locale.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const cloudEnabled = !!(url && key);

export const supabase: SupabaseClient | null = cloudEnabled
  ? createClient(url!, key!, {
      auth: {
        // PKCE: il ritorno dal login arriva come ?code=… nella query string,
        // compatibile con l'HashRouter (il flusso "implicit" userebbe l'#hash).
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'gymlog-auth',
      },
    })
  : null;

/** Indirizzo a cui Supabase rimanda dopo il login con Google: la pagina corrente senza #hash né query. */
export const redirectUrl = () => window.location.origin + window.location.pathname;

const PAGE = 1000;

export function supabaseRemote(sb: SupabaseClient): Remote {
  return {
    async push(rows) {
      const { error } = await sb.rpc('push_records', { rows });
      if (error) throw new Error(error.message);
    },
    async pull(since) {
      const out: RemoteRow[] = [];
      for (let from = 0; ; from += PAGE) {
        let q = sb.from('records').select('tbl,id,data,deleted,updated_at,server_ts')
          .order('server_ts').order('tbl').order('id').range(from, from + PAGE - 1);
        if (since) q = q.gt('server_ts', since);
        const { data, error } = await q;
        if (error) throw new Error(error.message);
        out.push(...(data as RemoteRow[]));
        if (data.length < PAGE) break;
      }
      return out;
    },
  };
}

/** Cancella tutti i dati dell'utente dal cloud (le righe sono filtrate dalla RLS). */
export async function deleteRemoteData(sb: SupabaseClient, userId: string) {
  const { error } = await sb.from('records').delete().eq('user_id', userId);
  if (error) throw new Error(error.message);
}
