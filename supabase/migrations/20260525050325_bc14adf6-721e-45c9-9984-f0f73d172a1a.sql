-- Switch has_role to SECURITY INVOKER. The function only checks the caller's
-- own roles, and RLS on user_roles already restricts visibility to the caller's
-- own rows, so the result is identical without needing elevated privileges.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;