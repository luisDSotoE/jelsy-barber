-- Ejecutar DESPUÉS de desplegar la Edge Function `send-reminders`.
-- Reemplaza <PROJECT_REF> y <CRON_SECRET> (el mismo valor que pusiste en `supabase secrets set CRON_SECRET=...`).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'jelsy-send-reminders',
  '* * * * *',
  $$ select net.http_post(
       url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-reminders',
       headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>', 'Content-Type', 'application/json'),
       body := '{}'::jsonb
     ) $$
);
