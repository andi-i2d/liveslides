-- Optional, aber empfohlen: kleine Tabelle, die der Wach-Ping (scripts/keepalive.mjs) abfragt.
-- Supabase pausiert Free-Projekte nach einer Woche mit zu wenig Datenbank-Aktivität. Die App selbst nutzt keine Tabellen
-- (nur Realtime-Broadcast), daher gäbe es ohne diese Tabelle keine Datenbank-Abfragen.
-- Einmal ausführen: Supabase-Dashboard → SQL Editor → New query → einfügen → Run.

create table if not exists public.keepalive (
  id int primary key default 1,
  note text not null default 'Wird nur vom Wach-Ping gelesen',
  pinged_at timestamptz not null default now(),
  constraint keepalive_single_row check (id = 1)
);

insert into public.keepalive (id) values (1) on conflict (id) do nothing;

-- Nur lesen für den öffentlichen anon-Schlüssel; Schreiben ist nicht erlaubt.
alter table public.keepalive enable row level security;

drop policy if exists "anon darf keepalive lesen" on public.keepalive;
create policy "anon darf keepalive lesen" on public.keepalive for select to anon using (true);

grant select on public.keepalive to anon;
