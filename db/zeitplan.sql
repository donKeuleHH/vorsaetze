-- Schaut jede Minute nach, ob eine Erinnerung fällig ist (nur wenn ein Handy angemeldet ist).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('erinnern', '* * * * *', $$
  select net.http_post(
    url := 'https://ixezcxllreiwezlhddqp.supabase.co/functions/v1/erinnern',
    headers := jsonb_build_object('content-type', 'application/json', 'x-zeitplan', (select wert from public.app_intern where name = 'zeitplan')),
    body := '{}'::jsonb, timeout_milliseconds := 20000)
  where exists (select 1 from public.push_abos)
$$);
-- Nachts aufräumen
select cron.schedule('erinnern-aufraeumen', '17 3 * * *', $$
  delete from public.erinnerung_gesendet where am < now() - interval '7 days';
  delete from cron.job_run_details where end_time < now() - interval '3 days';
$$);
