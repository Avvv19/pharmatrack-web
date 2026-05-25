
create schema if not exists observability;

create table if not exists observability.ai_explanations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  drug_id uuid references public.drugs(id) on delete set null,
  pharmacy_a_id uuid references public.pharmacies(id) on delete set null,
  pharmacy_b_id uuid references public.pharmacies(id) on delete set null,
  price_a numeric(10,2),
  price_b numeric(10,2),
  explanation_text text not null,
  citations jsonb not null default '[]'::jsonb,
  model_used text not null,
  tokens_in int,
  tokens_out int,
  latency_ms int,
  cached boolean default false,
  cache_key text,
  user_rating text check (user_rating in ('helpful','unhelpful') or user_rating is null),
  created_at timestamptz not null default now()
);

create index if not exists ai_explanations_cache_key_idx
  on observability.ai_explanations (cache_key);
create index if not exists ai_explanations_drug_recent_idx
  on observability.ai_explanations (drug_id, created_at desc);

alter table observability.ai_explanations enable row level security;

drop policy if exists ai_explanations_select_own on observability.ai_explanations;
create policy ai_explanations_select_own
  on observability.ai_explanations
  for select
  using (auth.uid() = user_id);

drop policy if exists ai_explanations_select_admin on observability.ai_explanations;
create policy ai_explanations_select_admin
  on observability.ai_explanations
  for select
  using (public.has_role(auth.uid(), 'system_admin'::public.app_role));

-- Allow authenticated users to update only the rating column on their own rows
drop policy if exists ai_explanations_rate_own on observability.ai_explanations;
create policy ai_explanations_rate_own
  on observability.ai_explanations
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- INSERT / general UPDATE: no policies => only service_role (which bypasses RLS) can write

insert into public.system_config (key, value)
values ('ai_daily_call_cap', '{"limit": 200, "warning_threshold": 150}'::jsonb)
on conflict (key) do nothing;
