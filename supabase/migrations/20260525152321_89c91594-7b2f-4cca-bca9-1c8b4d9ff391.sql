CREATE OR REPLACE FUNCTION public.prices_near_zip(
  p_drug_id uuid,
  p_zip text,
  p_radius_miles integer DEFAULT 25
)
RETURNS TABLE (
  price_id uuid,
  pharmacy_id uuid,
  pharmacy_name text,
  chain_name text,
  city text,
  state text,
  zip text,
  distance_miles numeric,
  price_cash numeric,
  price_insurance numeric,
  price_coupon numeric,
  trust_score numeric,
  reported_at timestamptz,
  verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH center AS (
    SELECT AVG(latitude)::numeric AS lat, AVG(longitude)::numeric AS lng
    FROM public.pharmacies
    WHERE zip = p_zip AND latitude IS NOT NULL AND longitude IS NOT NULL
  )
  SELECT
    pr.id,
    ph.id,
    ph.name,
    ph.chain_name,
    ph.city,
    ph.state,
    ph.zip,
    ROUND((3958.8 * 2 * ASIN(SQRT(
      POWER(SIN(RADIANS((ph.latitude - c.lat) / 2)), 2) +
      COS(RADIANS(c.lat)) * COS(RADIANS(ph.latitude)) *
      POWER(SIN(RADIANS((ph.longitude - c.lng) / 2)), 2)
    )))::numeric, 2) AS distance_miles,
    pr.price_cash,
    pr.price_insurance,
    pr.price_coupon,
    pr.trust_score,
    pr.reported_at,
    pr.verified
  FROM public.prices pr
  JOIN public.pharmacies ph ON ph.id = pr.pharmacy_id
  CROSS JOIN center c
  WHERE pr.drug_id = p_drug_id
    AND ph.latitude IS NOT NULL
    AND ph.longitude IS NOT NULL
    AND c.lat IS NOT NULL
    AND (3958.8 * 2 * ASIN(SQRT(
      POWER(SIN(RADIANS((ph.latitude - c.lat) / 2)), 2) +
      COS(RADIANS(c.lat)) * COS(RADIANS(ph.latitude)) *
      POWER(SIN(RADIANS((ph.longitude - c.lng) / 2)), 2)
    ))) <= p_radius_miles
  ORDER BY pr.price_cash ASC NULLS LAST
  LIMIT 200;
$$;

GRANT EXECUTE ON FUNCTION public.prices_near_zip(uuid, text, integer) TO anon, authenticated;