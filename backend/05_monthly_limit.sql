-- SETTINGS (change the limit any time, no code changes needed)
create table if not exists public.app_settings (
  key text primary key,
  value int not null
);
alter table public.app_settings enable row level security;  -- no policies: users can't read or edit it
insert into public.app_settings (key, value)
values ('free_monthly_requests', 5)
on conflict (key) do nothing;

-- Everyone with a profile has access (no 14-day trial cutoff any more)
create or replace function public.has_active_access(p_user uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = p_user);
$$;

-- Usage for the current calendar month (resets on the 1st)
drop function if exists public.get_my_plan();
create or replace function public.get_my_plan()
returns table (plan text, expires_at timestamptz, requests_used int, requests_limit int)
language sql stable security definer set search_path = public as $$
  select 'free'::text,
         null::timestamptz,
         (select count(*)::int from exchange_requests
           where sender_id = auth.uid() and created_at >= date_trunc('month', now())),
         (select value from app_settings where key = 'free_monthly_requests');
$$;
grant execute on function public.get_my_plan() to authenticated;

-- Sending a request now enforces the monthly limit
create or replace function public.create_exchange_request(
  p_receiver uuid, p_offered_listing uuid, p_requested_listing uuid, p_terms text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  new_id uuid;
  lim int;
  used int;
begin
  if me is null then raise exception 'Not logged in'; end if;

  select value into lim from app_settings where key = 'free_monthly_requests';
  select count(*) into used from exchange_requests
    where sender_id = me and created_at >= date_trunc('month', now());
  if used >= coalesce(lim, 5) then
    raise exception 'Monthly request limit reached (% per month). Your limit resets on the 1st.', coalesce(lim, 5);
  end if;

  if p_receiver = me then raise exception 'You cannot send a request to yourself'; end if;
  if length(trim(coalesce(p_terms,''))) < 10 then raise exception 'Please describe the exchange terms'; end if;
  if not exists (select 1 from listings where id = p_offered_listing and user_id = me and is_active)
    then raise exception 'Invalid offered listing'; end if;
  if not exists (select 1 from listings where id = p_requested_listing and user_id = p_receiver and is_active)
    then raise exception 'Invalid requested listing'; end if;

  insert into exchange_requests (sender_id, receiver_id, offered_listing_id, requested_listing_id, terms_text, last_edited_by)
  values (me, p_receiver, p_offered_listing, p_requested_listing, trim(p_terms), me)
  returning id into new_id;
  return new_id;
end $$;

-- Switch off payment submissions for now (only if that function exists)
do $$
begin
  if to_regprocedure('public.submit_payment(text,text,text,text)') is not null then
    revoke execute on function public.submit_payment(text,text,text,text) from authenticated;
  end if;
end $$;