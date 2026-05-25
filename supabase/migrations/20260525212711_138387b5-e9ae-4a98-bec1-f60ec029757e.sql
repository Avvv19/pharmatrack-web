CREATE OR REPLACE FUNCTION public.check_price_alerts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
-- =====================================================================
-- check_price_alerts()
-- =====================================================================
-- Strategy:
--   For every active alert, find the SINGLE BEST matching price across
--   all pharmacies (lowest price_cash, ties broken by highest trust_score)
--   and queue exactly ONE email per (user, alert) per trigger.
--
-- Deduplication:
--   DISTINCT ON (a.id) ordered by p.price_cash ASC, p.trust_score DESC
--   guarantees one row per alert -> one outbox row per alert.
--
-- Cooldown:
--   COALESCE(a.last_triggered_at, 'epoch') < now() - interval '24 hours'
--   ensures NULL last_triggered_at is treated as "long ago" and the
--   alert can fire on its first qualifying tick.
--
-- Atomicity:
--   The outbox INSERT and the alerts UPDATE (last_triggered_at = now())
--   run inside the same PL/pgSQL transaction. A failure mid-loop rolls
--   back the partial work; the alert won't be marked triggered if its
--   email couldn't be queued.
--
-- Circuit breaker:
--   If more than 500 alerts would fire in one run, abort and log an
--   admin warning to email_outbox (status='failed') instead of queueing.
--   This guards against price-feed corruption / bad imports flooding
--   users.
--
-- DO NOT replace this with a per-price-row loop -- that was the original
-- bug. Each (alert, price) match must collapse to ONE email.
-- =====================================================================
declare
  v_count int := 0;
  v_fire_count int := 0;
  r record;
  v_compare_url text;
begin
  -- Materialize the deduped candidate set once, then check the size
  -- (circuit breaker) before doing any side-effecting work.
  create temp table _best_prices on commit drop as
    select distinct on (a.id)
      a.id              as alert_id,
      a.user_id,
      a.threshold_price,
      a.drug_id,
      p.id              as price_id,
      p.price_cash,
      p.pharmacy_id,
      p.trust_score,
      d.brand_name,
      d.generic_name,
      d.strength,
      ph.name           as pharmacy_name,
      ph.chain_name,
      ph.zip            as pharmacy_zip,
      pr.email          as user_email,
      pr.full_name      as user_name
    from public.alerts a
    join public.prices p      on p.drug_id = a.drug_id
    join public.drugs d       on d.id = a.drug_id
    join public.pharmacies ph on ph.id = p.pharmacy_id
    join public.profiles pr   on pr.id = a.user_id
    where a.is_active = true
      and a.threshold_price is not null
      and p.price_cash is not null
      and p.price_cash <= a.threshold_price
      and coalesce(p.trust_score, 0) >= 0.6
      and p.reported_at >= now() - interval '7 days'
      and coalesce(a.last_triggered_at, 'epoch'::timestamptz)
          < now() - interval '24 hours'
      and pr.email is not null
    order by a.id, p.price_cash asc, p.trust_score desc;

  select count(*) into v_fire_count from _best_prices;

  -- Circuit breaker: refuse to spam users if something went sideways.
  if v_fire_count > 500 then
    insert into public.email_outbox (to_email, template, payload, status, last_error, attempts)
    values (
      'admin@pharmatrack.local',
      'admin_alert',
      jsonb_build_object(
        'event', 'circuit_breaker_tripped',
        'fire_count', v_fire_count,
        'tripped_at', now()
      ),
      'failed',
      'check_price_alerts aborted: would have fired ' || v_fire_count || ' alerts in one tick',
      99
    );
    raise warning 'check_price_alerts circuit breaker tripped: % alerts', v_fire_count;
    return 0;
  end if;

  for r in select * from _best_prices loop
    v_compare_url := 'https://id-preview--c715768d-18a5-4bc4-b4e7-2249d01d0dae.lovable.app/compare?drug_id=' || r.drug_id::text;

    -- Insert outbox row + flip cooldown atomically within this iteration.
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
$function$;

-- Minimal grants: cron runs as postgres which is owner; deny others.
REVOKE ALL ON FUNCTION public.check_price_alerts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_price_alerts() TO postgres, service_role;