-- =====================================================
-- ENUMS
-- =====================================================
create type public.app_role as enum (
  'patient',
  'pharmacy_admin',
  'pharmacy_staff',
  'enterprise_admin',
  'clinician',
  'compliance_officer',
  'system_admin'
);

create type public.consent_type as enum (
  'data_collection',
  'ai_processing',
  'analytics',
  'marketing'
);

-- =====================================================
-- HELPER: updated_at trigger
-- =====================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================
-- PROFILES
-- =====================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  organization_name text,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- =====================================================
-- USER ROLES (separate table — prevents privilege escalation)
-- =====================================================
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;

-- =====================================================
-- AUTO-PROVISION PROFILE + DEFAULT ROLE ON SIGNUP
-- =====================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
  );

  insert into public.user_roles (user_id, role)
  values (new.id, 'patient');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================
-- DRUGS (publicly readable)
-- =====================================================
create table public.drugs (
  id uuid primary key default gen_random_uuid(),
  ndc_code text unique,
  brand_name text,
  generic_name text not null,
  manufacturer text,
  dosage_form text,
  strength text,
  is_generic boolean default false,
  therapeutic_class text,
  description text,
  created_at timestamptz not null default now()
);

create index drugs_generic_name_idx on public.drugs (lower(generic_name));
create index drugs_brand_name_idx on public.drugs (lower(brand_name));
create index drugs_class_idx on public.drugs (therapeutic_class);

alter table public.drugs enable row level security;

-- =====================================================
-- PHARMACIES (publicly readable)
-- =====================================================
create table public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  chain_name text,
  address text,
  city text,
  state text,
  zip text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  phone text,
  hours text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index pharmacies_zip_idx on public.pharmacies (zip);
create index pharmacies_chain_idx on public.pharmacies (chain_name);

alter table public.pharmacies enable row level security;

-- =====================================================
-- PRICES (publicly readable; trust score is computed)
-- =====================================================
create table public.prices (
  id uuid primary key default gen_random_uuid(),
  drug_id uuid not null references public.drugs(id) on delete cascade,
  pharmacy_id uuid not null references public.pharmacies(id) on delete cascade,
  price_cash numeric(10,2),
  price_insurance numeric(10,2),
  price_coupon numeric(10,2),
  quantity int default 30,
  unit text default 'tablets',
  confidence_score numeric(3,2) default 0.80,
  source_reliability numeric(3,2) default 0.80,
  freshness_decay numeric(3,2) default 1.00,
  trust_score numeric(4,3) generated always as (
    least(1.000, coalesce(confidence_score,0) * coalesce(source_reliability,0) * coalesce(freshness_decay,0))
  ) stored,
  source text default 'partner_feed',
  reported_at timestamptz not null default now(),
  verified boolean not null default false
);

create index prices_drug_pharmacy_idx on public.prices (drug_id, pharmacy_id, reported_at desc);
create index prices_trust_idx on public.prices (trust_score desc);

alter table public.prices enable row level security;

-- =====================================================
-- SAVED DRUGS
-- =====================================================
create table public.saved_drugs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  drug_id uuid not null references public.drugs(id) on delete cascade,
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, drug_id)
);

alter table public.saved_drugs enable row level security;

-- =====================================================
-- ALERTS
-- =====================================================
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  drug_id uuid not null references public.drugs(id) on delete cascade,
  pharmacy_id uuid references public.pharmacies(id) on delete set null,
  alert_type text not null default 'price_drop',
  threshold_price numeric(10,2),
  is_active boolean not null default true,
  channel text not null default 'email',
  last_triggered_at timestamptz,
  created_at timestamptz not null default now()
);

create index alerts_user_idx on public.alerts (user_id, is_active);

alter table public.alerts enable row level security;

-- =====================================================
-- CONSENT RECORDS
-- =====================================================
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  consent_type public.consent_type not null,
  granted boolean not null,
  version text not null default '1.0',
  granted_at timestamptz not null default now(),
  ip_address text
);

create index consent_user_idx on public.consent_records (user_id, consent_type);

alter table public.consent_records enable row level security;

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- Profiles: user can read/update own; admins can read all
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_select_admin" on public.profiles
  for select using (public.has_role(auth.uid(), 'system_admin') or public.has_role(auth.uid(), 'compliance_officer'));
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);
create policy "profiles_insert_self" on public.profiles
  for insert with check (auth.uid() = id);

-- User roles: user can read own roles; admins can read all
create policy "user_roles_select_own" on public.user_roles
  for select using (auth.uid() = user_id);
create policy "user_roles_select_admin" on public.user_roles
  for select using (public.has_role(auth.uid(), 'system_admin'));

-- Drugs / pharmacies / prices: public read
create policy "drugs_public_read" on public.drugs
  for select using (true);
create policy "pharmacies_public_read" on public.pharmacies
  for select using (true);
create policy "prices_public_read" on public.prices
  for select using (true);

-- Saved drugs
create policy "saved_drugs_select_own" on public.saved_drugs
  for select using (auth.uid() = user_id);
create policy "saved_drugs_insert_own" on public.saved_drugs
  for insert with check (auth.uid() = user_id);
create policy "saved_drugs_delete_own" on public.saved_drugs
  for delete using (auth.uid() = user_id);
create policy "saved_drugs_update_own" on public.saved_drugs
  for update using (auth.uid() = user_id);

-- Alerts
create policy "alerts_select_own" on public.alerts
  for select using (auth.uid() = user_id);
create policy "alerts_insert_own" on public.alerts
  for insert with check (auth.uid() = user_id);
create policy "alerts_update_own" on public.alerts
  for update using (auth.uid() = user_id);
create policy "alerts_delete_own" on public.alerts
  for delete using (auth.uid() = user_id);

-- Consent records: insert-only for self, read own
create policy "consent_select_own" on public.consent_records
  for select using (auth.uid() = user_id);
create policy "consent_insert_own" on public.consent_records
  for insert with check (auth.uid() = user_id);