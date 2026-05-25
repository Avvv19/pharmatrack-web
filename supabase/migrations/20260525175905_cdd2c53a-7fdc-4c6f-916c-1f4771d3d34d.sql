UPDATE public.prices
SET
  reported_at = now() - (random() * interval '21 days'),
  freshness_decay = GREATEST(0.4, 1 - random() * 0.6)
WHERE reported_at > now() - interval '1 hour';