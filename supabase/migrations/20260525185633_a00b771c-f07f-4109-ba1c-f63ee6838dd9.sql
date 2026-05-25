
-- Lock down check_price_alerts (security definer)
revoke execute on function public.check_price_alerts() from public, anon, authenticated;

-- Reschedule dispatcher without vault dependency
do $$
begin
  perform cron.unschedule('dispatch-emails-every-5min');
exception when others then null;
end $$;

select cron.schedule(
  'dispatch-emails-every-5min',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://tkudaassuehujufwlwne.supabase.co/functions/v1/dispatch-emails',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
  $$
);
