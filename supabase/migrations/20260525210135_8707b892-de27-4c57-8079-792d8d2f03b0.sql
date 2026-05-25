-- drugs
ALTER TABLE public.drugs ADD COLUMN IF NOT EXISTS dea_schedule text;
ALTER TABLE public.drugs ADD COLUMN IF NOT EXISTS fda_approval_date date;
ALTER TABLE public.drugs ADD COLUMN IF NOT EXISTS rxnorm_cui text;
ALTER TABLE public.drugs ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS drugs_search_idx
  ON public.drugs
  USING GIN (to_tsvector('english', coalesce(brand_name, '') || ' ' || coalesce(generic_name, '')));

-- pharmacies
ALTER TABLE public.pharmacies ADD COLUMN IF NOT EXISTS npi_number text;
ALTER TABLE public.pharmacies ADD COLUMN IF NOT EXISTS hours_jsonb jsonb;

-- prices
ALTER TABLE public.prices ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS prices_drug_pharmacy_reported_idx
  ON public.prices (drug_id, pharmacy_id, reported_at DESC);

-- organizations table (created first, no policies yet)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL,
  npi text,
  tax_id_encrypted text,
  subscription_tier text NOT NULL DEFAULT 'free',
  subscription_status text NOT NULL DEFAULT 'active',
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organizations_type_check CHECK (
    type IN ('patient_household','pharmacy','health_system','employer','payer','partner')
  )
);

DROP TRIGGER IF EXISTS organizations_set_updated_at ON public.organizations;
CREATE TRIGGER organizations_set_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- profiles.organization_id (must exist BEFORE the org RLS policy references it)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS profiles_organization_id_idx
  ON public.profiles (organization_id);

-- organizations RLS policies (now safe to reference profiles.organization_id)
DROP POLICY IF EXISTS organizations_select_member ON public.organizations;
CREATE POLICY organizations_select_member ON public.organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.organization_id = organizations.id
    )
    OR public.has_role(auth.uid(), 'system_admin')
  );

DROP POLICY IF EXISTS organizations_insert_admin ON public.organizations;
CREATE POLICY organizations_insert_admin ON public.organizations
  FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'system_admin'));

DROP POLICY IF EXISTS organizations_update_admin ON public.organizations;
CREATE POLICY organizations_update_admin ON public.organizations
  FOR UPDATE USING (public.has_role(auth.uid(), 'system_admin'));

DROP POLICY IF EXISTS organizations_delete_admin ON public.organizations;
CREATE POLICY organizations_delete_admin ON public.organizations
  FOR DELETE USING (public.has_role(auth.uid(), 'system_admin'));

-- reserved schemas
CREATE SCHEMA IF NOT EXISTS governance;
CREATE SCHEMA IF NOT EXISTS observability;