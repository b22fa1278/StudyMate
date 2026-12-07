-- И-мэйл сануулгыг 5 минут тутам илгээх (Supabase → SQL Editor дээр нэг удаа ажиллуулна).
-- <PROJECT_REF> болон <CRON_SECRET>-ийг өөрийнхөөрөө солино.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'studymate-send-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
    body    := '{}'::jsonb
  );
  $$
);

-- Зогсоох: select cron.unschedule('studymate-send-reminders');
