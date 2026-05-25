
create or replace function public.rate_ai_explanation(p_id uuid, p_rating text)
returns void
language plpgsql
security definer
set search_path = public, observability
as $$
begin
  if p_rating not in ('helpful','unhelpful') then
    raise exception 'invalid rating';
  end if;
  update observability.ai_explanations
     set user_rating = p_rating
   where id = p_id
     and user_id = auth.uid();
end;
$$;

revoke all on function public.rate_ai_explanation(uuid, text) from public;
grant execute on function public.rate_ai_explanation(uuid, text) to authenticated;
