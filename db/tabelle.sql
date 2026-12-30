-- Eine Zeile pro Nutzer. Jeder sieht und ändert nur seine eigene.
create table public.vorsaetze_daten (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  daten jsonb not null default '{}'::jsonb,
  aktualisiert timestamptz not null default now()
);
alter table public.vorsaetze_daten enable row level security;
revoke all on public.vorsaetze_daten from anon, authenticated;
grant select, insert, update on public.vorsaetze_daten to authenticated;
create policy "nur eigene Zeile" on public.vorsaetze_daten for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
