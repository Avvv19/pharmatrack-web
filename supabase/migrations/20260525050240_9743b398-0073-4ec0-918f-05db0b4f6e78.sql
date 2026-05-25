-- Fix: function search_path mutable on set_updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Revoke execute from anon/authenticated on internal trigger helpers.
-- These are only meant to be invoked by triggers, not via the API.
revoke execute on function public.set_updated_at() from anon, authenticated, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- has_role is intentionally callable by authenticated users (RLS policies depend on it).
-- It's safe because it only reads role data and doesn't escalate privileges.
revoke execute on function public.has_role(uuid, public.app_role) from anon, public;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;