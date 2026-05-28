
CREATE TABLE IF NOT EXISTS public.price_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  drug_id uuid NOT NULL,
  pharmacy_id uuid NOT NULL,
  price_cash numeric,
  trust_score numeric,
  snapshot_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_snapshots_drug_time_idx ON public.price_snapshots(drug_id, snapshot_at DESC);
GRANT SELECT ON public.price_snapshots TO anon, authenticated;
GRANT ALL ON public.price_snapshots TO service_role;
ALTER TABLE public.price_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY price_snapshots_public_read ON public.price_snapshots FOR SELECT USING (true);

CREATE TABLE IF NOT EXISTS public.price_anomalies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  drug_id uuid NOT NULL,
  pharmacy_id uuid,
  anomaly_type text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  detected_at timestamptz NOT NULL DEFAULT now(),
  resolved boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS price_anomalies_unresolved_idx ON public.price_anomalies(detected_at DESC) WHERE resolved = false;
GRANT SELECT ON public.price_anomalies TO authenticated;
GRANT ALL ON public.price_anomalies TO service_role;
ALTER TABLE public.price_anomalies ENABLE ROW LEVEL SECURITY;
CREATE POLICY price_anomalies_admin_read ON public.price_anomalies FOR SELECT TO authenticated USING (has_role(auth.uid(), 'system_admin'::app_role));

-- Public contact-sales table for /b2b
CREATE TABLE IF NOT EXISTS public.contact_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  work_email text NOT NULL,
  organization text NOT NULL,
  org_type text,
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.contact_sales TO anon, authenticated;
GRANT SELECT ON public.contact_sales TO authenticated;
GRANT ALL ON public.contact_sales TO service_role;
ALTER TABLE public.contact_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY contact_sales_anyone_insert ON public.contact_sales FOR INSERT WITH CHECK (true);
CREATE POLICY contact_sales_admin_read ON public.contact_sales FOR SELECT TO authenticated USING (has_role(auth.uid(), 'system_admin'::app_role));
