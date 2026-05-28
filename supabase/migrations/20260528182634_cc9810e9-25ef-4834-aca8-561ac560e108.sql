-- =========================
-- PHASE A1: pharmacies additive schema
-- =========================
CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE public.pharmacies
  ADD COLUMN IF NOT EXISTS npi text,
  ADD COLUMN IF NOT EXISTS taxonomy_code text,
  ADD COLUMN IF NOT EXISTS taxonomy_description text,
  ADD COLUMN IF NOT EXISTS enumeration_date date,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS data_source text DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS last_verified_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS future_geocode_queue boolean DEFAULT true;

ALTER TABLE public.pharmacies DROP CONSTRAINT IF EXISTS pharmacies_status_check;
ALTER TABLE public.pharmacies
  ADD CONSTRAINT pharmacies_status_check CHECK (status IN ('active','deactivated'));

ALTER TABLE public.pharmacies DROP CONSTRAINT IF EXISTS pharmacies_data_source_check;
ALTER TABLE public.pharmacies
  ADD CONSTRAINT pharmacies_data_source_check
  CHECK (data_source IN ('manual','nppes','cost_plus','marley','honeybee','seed'));

UPDATE public.pharmacies SET npi = npi_number WHERE npi IS NULL AND npi_number IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS pharmacies_npi_unique
  ON public.pharmacies(npi) WHERE npi IS NOT NULL;
CREATE INDEX IF NOT EXISTS pharmacies_zip_active_idx
  ON public.pharmacies(zip, status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS pharmacies_state_active_idx
  ON public.pharmacies(state, status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS pharmacies_name_lower_idx
  ON public.pharmacies USING gin (lower(name) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS pharmacies_latlng_idx
  ON public.pharmacies(latitude, longitude) WHERE latitude IS NOT NULL;

-- =========================
-- PHASE B1: nadac_prices
-- =========================
CREATE TABLE IF NOT EXISTS public.nadac_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ndc_code text NOT NULL,
  drug_id uuid REFERENCES public.drugs(id) ON DELETE SET NULL,
  ndc_description text,
  nadac_per_unit numeric(10,4) NOT NULL,
  pricing_unit text,
  effective_date date NOT NULL,
  pricing_type text,
  otc boolean DEFAULT false,
  classification text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ndc_code, effective_date)
);
GRANT SELECT ON public.nadac_prices TO anon, authenticated;
GRANT ALL ON public.nadac_prices TO service_role;
ALTER TABLE public.nadac_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "nadac_prices public read"
  ON public.nadac_prices FOR SELECT USING (true);
CREATE INDEX IF NOT EXISTS nadac_prices_drug_idx ON public.nadac_prices(drug_id);
CREATE INDEX IF NOT EXISTS nadac_prices_effective_idx ON public.nadac_prices(effective_date DESC);
CREATE INDEX IF NOT EXISTS nadac_prices_ndc_idx ON public.nadac_prices(ndc_code);

-- =========================
-- PHASE B3: latest NADAC view
-- =========================
CREATE OR REPLACE VIEW public.drugs_with_nadac AS
SELECT
  d.*,
  n.nadac_per_unit AS latest_nadac,
  n.effective_date AS nadac_effective_date,
  n.classification AS nadac_classification,
  n.pricing_unit AS nadac_pricing_unit
FROM public.drugs d
LEFT JOIN LATERAL (
  SELECT nadac_per_unit, effective_date, classification, pricing_unit
  FROM public.nadac_prices
  WHERE drug_id = d.id
  ORDER BY effective_date DESC
  LIMIT 1
) n ON true;
GRANT SELECT ON public.drugs_with_nadac TO anon, authenticated;
GRANT ALL ON public.drugs_with_nadac TO service_role;

-- =========================
-- PHASE C1: Medicare formulary tables
-- =========================
CREATE TABLE IF NOT EXISTS public.medicare_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id text NOT NULL,
  plan_id text NOT NULL,
  plan_name text NOT NULL,
  organization_name text,
  plan_type text,
  effective_year int NOT NULL,
  state_coverage text[],
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (contract_id, plan_id, effective_year)
);
GRANT SELECT ON public.medicare_plans TO anon, authenticated;
GRANT ALL ON public.medicare_plans TO service_role;
ALTER TABLE public.medicare_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "medicare_plans public read" ON public.medicare_plans FOR SELECT USING (true);

CREATE TABLE IF NOT EXISTS public.medicare_formulary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid REFERENCES public.medicare_plans(id) ON DELETE CASCADE,
  rxnorm_cui text,
  drug_id uuid REFERENCES public.drugs(id) ON DELETE SET NULL,
  tier_level int CHECK (tier_level IN (1,2,3,4,5,6)),
  tier_label text,
  prior_authorization boolean NOT NULL DEFAULT false,
  step_therapy boolean NOT NULL DEFAULT false,
  quantity_limit boolean NOT NULL DEFAULT false,
  effective_year int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.medicare_formulary TO anon, authenticated;
GRANT ALL ON public.medicare_formulary TO service_role;
ALTER TABLE public.medicare_formulary ENABLE ROW LEVEL SECURITY;
CREATE POLICY "medicare_formulary public read" ON public.medicare_formulary FOR SELECT USING (true);
CREATE INDEX IF NOT EXISTS medicare_formulary_rxnorm_idx ON public.medicare_formulary(rxnorm_cui);
CREATE INDEX IF NOT EXISTS medicare_formulary_drug_idx  ON public.medicare_formulary(drug_id);
CREATE INDEX IF NOT EXISTS medicare_formulary_plan_idx  ON public.medicare_formulary(plan_id);

CREATE TABLE IF NOT EXISTS public.tier_copay_estimates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_type text NOT NULL,
  tier_level int NOT NULL,
  tier_label text NOT NULL,
  copay_low numeric(8,2),
  copay_high numeric(8,2),
  coinsurance_low numeric(5,2),
  coinsurance_high numeric(5,2),
  notes text,
  effective_year int NOT NULL,
  source_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_type, tier_level, effective_year)
);
GRANT SELECT ON public.tier_copay_estimates TO anon, authenticated;
GRANT ALL ON public.tier_copay_estimates TO service_role;
ALTER TABLE public.tier_copay_estimates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tier_copay_estimates public read" ON public.tier_copay_estimates FOR SELECT USING (true);

INSERT INTO public.tier_copay_estimates
  (plan_type, tier_level, tier_label, copay_low, copay_high, coinsurance_low, coinsurance_high, notes, effective_year, source_url)
VALUES
  ('PDP', 1, 'Generic',              0,  15, NULL, NULL, 'KFF 2026 Part D analysis', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-part-d/'),
  ('PDP', 2, 'Preferred Brand',     25,  47, NULL, NULL, 'KFF 2026 Part D analysis', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-part-d/'),
  ('PDP', 3, 'Non-Preferred Brand', 45, 100, NULL, NULL, 'KFF 2026 Part D analysis', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-part-d/'),
  ('PDP', 4, 'Specialty',         NULL,NULL,   25,  33, 'Coinsurance, not flat copay', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-part-d/'),
  ('PDP', 5, 'Select Care',          0,   0, NULL, NULL, '$0 select-care tier', 2026, 'https://www.cms.gov/medicare/prescription-drug-coverage'),
  ('PDP', 6, 'Vaccines',             0,   0, NULL, NULL, 'IRA: $0 ACIP vaccines', 2026, 'https://www.cms.gov/inflation-reduction-act-and-medicare'),
  ('MAPD', 1, 'Generic',             0,  10, NULL, NULL, 'KFF MAPD analysis', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-advantage/'),
  ('MAPD', 2, 'Preferred Brand',    15,  35, NULL, NULL, 'KFF MAPD analysis', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-advantage/'),
  ('MAPD', 3, 'Non-Preferred',      35,  80, NULL, NULL, 'KFF MAPD analysis', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-advantage/'),
  ('MAPD', 4, 'Specialty',        NULL,NULL,   25,  30, 'Coinsurance', 2026, 'https://www.kff.org/medicare/issue-brief/medicare-advantage/'),
  ('COMMERCIAL_PPO', 1, 'Generic',          5,  15, NULL, NULL, 'KFF EHBS 2025', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/'),
  ('COMMERCIAL_PPO', 2, 'Preferred Brand', 30,  50, NULL, NULL, 'KFF EHBS 2025', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/'),
  ('COMMERCIAL_PPO', 3, 'Non-Preferred',   50, 100, NULL, NULL, 'KFF EHBS 2025', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/'),
  ('COMMERCIAL_PPO', 4, 'Specialty',     NULL,NULL,   20,  40, 'Typical cap $100-300', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/'),
  ('COMMERCIAL_HMO', 1, 'Generic',          5,  10, NULL, NULL, 'KFF EHBS 2025', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/'),
  ('COMMERCIAL_HMO', 2, 'Preferred Brand', 25,  40, NULL, NULL, 'KFF EHBS 2025', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/'),
  ('COMMERCIAL_HMO', 3, 'Non-Preferred',   45,  90, NULL, NULL, 'KFF EHBS 2025', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/'),
  ('COMMERCIAL_HMO', 4, 'Specialty',     NULL,NULL,   15,  30, 'Typical coinsurance', 2026, 'https://www.kff.org/report-section/ehbs-2025-section-9/')
ON CONFLICT (plan_type, tier_level, effective_year) DO NOTHING;

-- =========================
-- PHASE D1: transparent_pharmacy_prices
-- =========================
CREATE TABLE IF NOT EXISTS public.transparent_pharmacy_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_source text NOT NULL CHECK (pharmacy_source IN ('cost_plus','marley','honeybee','amazon_pharmacy')),
  source_url text,
  drug_id uuid REFERENCES public.drugs(id) ON DELETE SET NULL,
  ndc_code text,
  drug_name_at_source text NOT NULL,
  strength text,
  quantity int,
  cash_price numeric(10,2) NOT NULL,
  shipping_cost numeric(10,2) DEFAULT 0,
  total_price numeric(10,2) GENERATED ALWAYS AS (cash_price + COALESCE(shipping_cost, 0)) STORED,
  prescription_required boolean NOT NULL DEFAULT true,
  in_stock boolean NOT NULL DEFAULT true,
  last_verified_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.transparent_pharmacy_prices TO anon, authenticated;
GRANT ALL ON public.transparent_pharmacy_prices TO service_role;
ALTER TABLE public.transparent_pharmacy_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "transparent_pharmacy_prices public read"
  ON public.transparent_pharmacy_prices FOR SELECT USING (true);
CREATE INDEX IF NOT EXISTS tpp_drug_idx ON public.transparent_pharmacy_prices(drug_id);
CREATE INDEX IF NOT EXISTS tpp_source_idx ON public.transparent_pharmacy_prices(pharmacy_source);