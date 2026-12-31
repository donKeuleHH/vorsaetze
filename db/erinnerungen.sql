-- Handys, die Mitteilungen bekommen. Jeder sieht und ändert nur seine eigenen.
create table public.push_abos (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) < 2000),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  zeitzone text not null default 'Europe/Berlin',
  angelegt timestamptz not null default now()
);
create index push_abos_user on public.push_abos (user_id);
alter table public.push_abos enable row level security;
revoke all on public.push_abos from anon, authenticated;
grant select, insert, update, delete on public.push_abos to authenticated;
create policy "nur eigene Handys" on public.push_abos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Merkt sich, was schon verschickt wurde, damit nichts doppelt kommt. Nur für den Server.
create table public.erinnerung_gesendet (
  endpoint text not null references public.push_abos (endpoint) on delete cascade,
  ziel_id text not null,
  tag date not null,
  uhrzeit text not null,
  am timestamptz not null default now(),
  primary key (endpoint, ziel_id, tag, uhrzeit)
);
alter table public.erinnerung_gesendet enable row level security;

-- Interne Schlüssel. Die App kommt nicht heran, nur der Server.
create table public.app_intern (name text primary key, wert text not null);
alter table public.app_intern enable row level security;

revoke all on public.erinnerung_gesendet, public.app_intern from anon, authenticated;
grant select, insert, update, delete on public.push_abos, public.erinnerung_gesendet, public.app_intern to service_role;
grant select on public.vorsaetze_daten to service_role;
insert into public.app_intern values ('zeitplan', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
