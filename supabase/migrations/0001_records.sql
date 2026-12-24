-- GymLog: schema per la sincronizzazione dei dati.
-- Da eseguire una volta in Supabase → SQL Editor (oppure con `supabase db push`).
--
-- Ogni record dell'app (palestra, scheda, allenamento, peso, nota…) è una riga:
-- (utente, tabella, id) → data jsonb. Il client tiene il modello completo in IndexedDB;
-- il server fa solo da "casella postale" sicura tra i dispositivi dello stesso utente.

create table if not exists public.records (
  user_id    uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  tbl        text    not null check (tbl in ('profile','gyms','workouts','sessions','runPresets','runs','weights','notes','customExercises')),
  id         text    not null check (char_length(id) <= 64),
  data       jsonb,                                   -- null quando deleted = true
  deleted    boolean not null default false,
  updated_at bigint  not null,                        -- updatedAt del client (ms): decide i conflitti
  server_ts  timestamptz not null default clock_timestamp(), -- quando il server l'ha ricevuto: cursore per il download
  primary key (user_id, tbl, id),
  constraint records_data_size check (data is null or pg_column_size(data) < 2000000)
);

create index if not exists records_user_server_ts on public.records (user_id, server_ts);

-- Row Level Security: ogni utente vede e modifica solo le proprie righe.
alter table public.records enable row level security;

drop policy if exists "records_own" on public.records;
create policy "records_own" on public.records
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;

-- Invio in blocco con "vince il più recente": una riga viene sovrascritta
-- solo se quella in arrivo ha updated_at maggiore. Gira con i permessi dell'utente (RLS attiva).
create or replace function public.push_records(rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 500 then
    raise exception 'rows must be an array of at most 500 items';
  end if;

  insert into public.records as r (user_id, tbl, id, data, deleted, updated_at, server_ts)
  select auth.uid(), x.tbl, x.id, case when coalesce(x.deleted, false) then null else x.data end,
         coalesce(x.deleted, false), x.updated_at, clock_timestamp()
  from jsonb_to_recordset(rows) as x(tbl text, id text, data jsonb, deleted boolean, updated_at bigint)
  on conflict (user_id, tbl, id) do update
    set data = excluded.data,
        deleted = excluded.deleted,
        updated_at = excluded.updated_at,
        server_ts = clock_timestamp()
    where r.updated_at < excluded.updated_at;

  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;
