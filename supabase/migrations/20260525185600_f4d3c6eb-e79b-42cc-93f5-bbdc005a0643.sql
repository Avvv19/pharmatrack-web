
-- Extensions
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault with schema vault;

-- Outbox table
create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  to_name text,
  template text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending',
  attempts int not null default 0,
  last_error text,
  sent_at timestamptz,
  resend_id text,
  created_at timestamptz not null default now()
);

create index if not exists email_outbox_status_created_idx
  on public.email_outbox (status, created_at);

alter table public.email_outbox enable row level security;

drop policy if exists email_outbox_admin_select on public.email_outbox;
create policy email_outbox_admin_select on public.email_outbox
  for select using (public.has_role(auth.uid(), 'system_admin'::app_role));

-- Price alert checker
create or replace function public.check_price_alerts()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int := 0;
  r record;
  v_compare_url text;
begin
  for r in
    select
      a.id              as alert_id,
      a.user_id,
      a.threshold_price,
      a.drug_id,
      p.price_cash,
      p.pharmacy_id,
      d.brand_name,
      d.generic_name,
      d.strength,
      ph.name           as pharmacy_name,
      ph.chain_name,
      ph.zip            as pharmacy_zip,
      pr.email          as user_email,
      pr.full_name      as user_name
    from public.alerts a
    join public.prices p   on p.drug_id = a.drug_id
    join public.drugs d    on d.id = a.drug_id
    join public.pharmacies ph on ph.id = p.pharmacy_id
    join public.profiles pr on pr.id = a.user_id
    where a.is_active = true
      and a.threshold_price is not null
      and p.price_cash is not null
      and p.price_cash <= a.threshold_price
      and coalesce(p.trust_score, 0) >= 0.6
      and p.reported_at >= now() - interval '7 days'
      and (a.last_triggered_at is null or a.last_triggered_at < now() - interval '24 hours')
      and pr.email is not null
    order by a.id, p.price_cash asc
  loop
    v_compare_url := 'https://id-preview--c715768d-18a5-4bc4-b4e7-2249d01d0dae.lovable.app/compare?drug_id=' || r.drug_id::text;

    insert into public.email_outbox (to_email, to_name, template, payload)
    values (
      r.user_email,
      r.user_name,
      'price_drop',
      jsonb_build_object(
        'drug_name', coalesce(r.brand_name, r.generic_name) || coalesce(' ' || r.strength, ''),
        'price', r.price_cash,
        'threshold', r.threshold_price,
        'pharmacy', coalesce(r.chain_name, r.pharmacy_name),
        'zip', r.pharmacy_zip,
        'compare_url', v_compare_url
      )
    );

    update public.alerts
       set last_triggered_at = now()
     where id = r.alert_id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- Store service role key in vault for cron dispatcher auth
-- (idempotent: replace if exists)
do $$
declare
  v_existing uuid;
begin
  select id into v_existing from vault.secrets where name = 'service_role_key';
  if v_existing is null then
    perform vault.create_secret(
      'REPLACE_WITH_SERVICE_ROLE_KEY',
      'service_role_key',
      'Service role key used by pg_cron to invoke edge functions'
    );
  end if;
end $$;

-- Schedule hourly alert check
do $$
begin
  perform cron.unschedule('check-price-alerts-hourly');
exception when others then null;
end $$;

select cron.schedule(
  'check-price-alerts-hourly',
  '0 * * * *',
  $$select public.check_price_alerts();$$
);

-- Schedule dispatcher every 5 minutes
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
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
