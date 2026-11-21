-- =========================================================
-- 0. HELPER: does this user have an active trial/membership?
-- =========================================================
create or replace function public.has_active_access(p_user uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = p_user
      and ((membership_status = 'active' and membership_expires_at > now())
           or trial_ends_at > now())
  );
$$;

-- =========================================================
-- 1. LISTINGS
-- =========================================================
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id int not null references public.skills(id),
  title text not null,
  description text,
  portfolio_url text,
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.listings enable row level security;

create policy "View active or own listings" on public.listings
  for select to authenticated using (is_active or user_id = auth.uid());
create policy "Create own listings" on public.listings
  for insert to authenticated with check (user_id = auth.uid());
create policy "Edit own listings" on public.listings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Delete own listings" on public.listings
  for delete to authenticated using (user_id = auth.uid());

-- =========================================================
-- 2. SKILL MATCHING
-- =========================================================
create or replace function public.get_matches()
returns table (
  match_id uuid, username text, full_name text, avatar_url text,
  avg_rating numeric, rating_count int,
  they_offer_i_want int, i_offer_they_want int, is_mutual boolean
)
language sql stable set search_path = public as $$
  with their_offers as (
    select o.user_id, count(*)::int as c
    from user_skills o
    join user_skills w on w.skill_id = o.skill_id and w.type = 'want' and w.user_id = auth.uid()
    where o.type = 'offer' and o.user_id <> auth.uid()
    group by o.user_id
  ),
  my_offers as (
    select w.user_id, count(*)::int as c
    from user_skills w
    join user_skills o on o.skill_id = w.skill_id and o.type = 'offer' and o.user_id = auth.uid()
    where w.type = 'want' and w.user_id <> auth.uid()
    group by w.user_id
  )
  select p.id, p.username, p.full_name, p.avatar_url, p.avg_rating, p.rating_count,
         coalesce(t.c,0), coalesce(m.c,0),
         (t.c is not null and m.c is not null)
  from profiles p
  left join their_offers t on t.user_id = p.id
  left join my_offers m on m.user_id = p.id
  where t.c is not null or m.c is not null
  order by (t.c is not null and m.c is not null) desc,
           coalesce(t.c,0) + coalesce(m.c,0) desc,
           p.avg_rating desc;
$$;

-- =========================================================
-- 3. EXCHANGE REQUESTS (bargaining workflow)
-- =========================================================
create table public.exchange_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  offered_listing_id uuid references public.listings(id) on delete set null,
  requested_listing_id uuid references public.listings(id) on delete set null,
  terms_text text not null,
  last_edited_by uuid not null,
  status text not null default 'pending'
    check (status in ('pending','countered','accepted','declined','completed','cancelled')),
  sender_confirmed boolean default false,
  receiver_confirmed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  check (sender_id <> receiver_id)
);
alter table public.exchange_requests enable row level security;

-- Users can only READ their own exchanges. All changes go through functions below.
create policy "Participants view exchange" on public.exchange_requests
  for select to authenticated using (auth.uid() in (sender_id, receiver_id));

-- Send a request (paywall enforced here)
create or replace function public.create_exchange_request(
  p_receiver uuid, p_offered_listing uuid, p_requested_listing uuid, p_terms text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); new_id uuid;
begin
  if me is null then raise exception 'Not logged in'; end if;
  if not has_active_access(me) then raise exception 'Active trial or membership required'; end if;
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

-- Counter-offer: edit terms (only the person who did NOT write the latest terms)
create or replace function public.counter_exchange(p_id uuid, p_terms text)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ex exchange_requests;
begin
  select * into ex from exchange_requests where id = p_id;
  if not found or me not in (ex.sender_id, ex.receiver_id) then raise exception 'Exchange not found'; end if;
  if ex.status not in ('pending','countered') then raise exception 'Exchange can no longer be changed'; end if;
  if ex.last_edited_by = me then raise exception 'Wait for the other person to respond'; end if;
  if not has_active_access(me) then raise exception 'Active trial or membership required'; end if;
  update exchange_requests
    set terms_text = trim(p_terms), last_edited_by = me, status = 'countered', updated_at = now()
    where id = p_id;
end $$;

-- Accept the latest terms (only the person who did NOT write them)
create or replace function public.accept_exchange(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ex exchange_requests;
begin
  select * into ex from exchange_requests where id = p_id;
  if not found or me not in (ex.sender_id, ex.receiver_id) then raise exception 'Exchange not found'; end if;
  if ex.status not in ('pending','countered') then raise exception 'Exchange is not open'; end if;
  if ex.last_edited_by = me then raise exception 'You cannot accept your own terms'; end if;
  if not has_active_access(me) then raise exception 'Active trial or membership required'; end if;
  update exchange_requests set status = 'accepted', updated_at = now() where id = p_id;
end $$;

create or replace function public.decline_exchange(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  update exchange_requests set status = 'declined', updated_at = now()
  where id = p_id and me in (sender_id, receiver_id) and status in ('pending','countered');
  if not found then raise exception 'Cannot decline this exchange'; end if;
end $$;

create or replace function public.cancel_exchange(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  update exchange_requests set status = 'cancelled', updated_at = now()
  where id = p_id and me in (sender_id, receiver_id) and status in ('pending','countered','accepted');
  if not found then raise exception 'Cannot cancel this exchange'; end if;
end $$;

-- Each side confirms the work was delivered; completes when both have confirmed
create or replace function public.confirm_completion(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ex exchange_requests;
begin
  select * into ex from exchange_requests where id = p_id;
  if not found or me not in (ex.sender_id, ex.receiver_id) then raise exception 'Exchange not found'; end if;
  if ex.status <> 'accepted' then raise exception 'Exchange must be accepted first'; end if;
  if me = ex.sender_id then update exchange_requests set sender_confirmed = true where id = p_id;
  else update exchange_requests set receiver_confirmed = true where id = p_id; end if;
  update exchange_requests
    set status = 'completed', updated_at = now()
    where id = p_id and sender_confirmed and receiver_confirmed;
end $$;

-- =========================================================
-- 4. MESSAGING (one thread per exchange)
-- =========================================================
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchange_requests(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) > 0 and length(body) <= 2000),
  created_at timestamptz default now()
);
create index on public.messages (exchange_id, created_at);
alter table public.messages enable row level security;

create policy "Participants read messages" on public.messages
  for select to authenticated using (
    exists (select 1 from exchange_requests e
            where e.id = exchange_id and auth.uid() in (e.sender_id, e.receiver_id)));
create policy "Participants send messages" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid() and exists (
      select 1 from exchange_requests e
      where e.id = exchange_id and auth.uid() in (e.sender_id, e.receiver_id)
        and e.status not in ('declined','cancelled')));

alter publication supabase_realtime add table public.messages;

-- =========================================================
-- 5. RATINGS (repeated-game reputation)
-- =========================================================
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchange_requests(id) on delete cascade,
  rater_id uuid not null references public.profiles(id) on delete cascade,
  ratee_id uuid not null references public.profiles(id) on delete cascade,
  score int not null check (score between 1 and 5),
  comment text,
  created_at timestamptz default now(),
  unique (exchange_id, rater_id)
);
alter table public.ratings enable row level security;

create policy "View ratings" on public.ratings
  for select to authenticated using (true);
create policy "Rate completed exchanges only" on public.ratings
  for insert to authenticated with check (
    rater_id = auth.uid() and exists (
      select 1 from exchange_requests e
      where e.id = exchange_id and e.status = 'completed'
        and ((e.sender_id = auth.uid() and e.receiver_id = ratee_id)
          or (e.receiver_id = auth.uid() and e.sender_id = ratee_id))));

create or replace function public.update_avg_rating()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set
    avg_rating = (select round(avg(score)::numeric, 2) from ratings where ratee_id = new.ratee_id),
    rating_count = (select count(*) from ratings where ratee_id = new.ratee_id)
  where id = new.ratee_id;
  return new;
end $$;

create trigger on_rating_added after insert on public.ratings
for each row execute function public.update_avg_rating();

-- =========================================================
-- 6. REPORTS / DISPUTES
-- =========================================================
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  exchange_id uuid references public.exchange_requests(id) on delete set null,
  reason text not null,
  status text default 'open' check (status in ('open','reviewed','resolved')),
  created_at timestamptz default now()
);
alter table public.reports enable row level security;
create policy "Create own reports" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid() and status = 'open');
create policy "View own reports" on public.reports
  for select to authenticated using (reporter_id = auth.uid());

-- =========================================================
-- 7. MANUAL PAYMENTS (JazzCash / Easypaisa) + MEMBERSHIP
-- =========================================================
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('monthly','annual')),
  amount int not null,
  transaction_id text not null,
  screenshot_url text,
  status text default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz default now()
);
alter table public.payments enable row level security;
create policy "Submit own payment" on public.payments
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "View own payments" on public.payments
  for select to authenticated using (user_id = auth.uid());

-- ADMIN ONLY: you run this yourself in the SQL Editor
create or replace function public.approve_payment(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare pay payments;
begin
  select * into pay from payments where id = p_id and status = 'pending';
  if not found then raise exception 'Payment not found or already processed'; end if;
  update payments set status = 'approved' where id = p_id;
  update profiles set
    membership_status = 'active',
    membership_expires_at = greatest(now(), coalesce(membership_expires_at, now()))
      + case when pay.plan = 'annual' then interval '1 year' else interval '1 month' end
  where id = pay.user_id;
end $$;
revoke execute on function public.approve_payment(uuid) from public, anon, authenticated;

-- =========================================================
-- 8. REFERRALS (+7 days for the referrer)
-- =========================================================
alter table public.profiles
  add column referral_code text unique
  default substr(md5(random()::text || clock_timestamp()::text), 1, 8);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz default now()
);
alter table public.referrals enable row level security;
create policy "View own referrals" on public.referrals
  for select to authenticated using (auth.uid() in (referrer_id, referred_id));

create or replace function public.redeem_referral(p_code text)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ref uuid;
begin
  select id into ref from profiles where referral_code = p_code;
  if ref is null then raise exception 'Invalid referral code'; end if;
  if ref = me then raise exception 'You cannot refer yourself'; end if;
  insert into referrals (referrer_id, referred_id) values (ref, me);  -- fails if already used
  update profiles set
    trial_ends_at = greatest(coalesce(trial_ends_at, now()), now()) + interval '7 days',
    membership_status = case when membership_status = 'expired' then 'trial' else membership_status end
  where id = ref;
end $$;

-- =========================================================
-- 9. DAILY EXPIRY JOB
-- (If this errors, enable pg_cron first: Database → Extensions → pg_cron)
-- =========================================================
create extension if not exists pg_cron;
select cron.schedule('expire-memberships', '0 0 * * *', $$
  update public.profiles set membership_status = 'expired'
  where (membership_status = 'active' and membership_expires_at < now())
     or (membership_status = 'trial' and trial_ends_at < now());
$$);
-- =========================================================
-- A. STORAGE BUCKETS (avatars = public, payment proofs = private)
-- =========================================================
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true), ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

-- Files must be uploaded into a folder named after the user's id,
-- e.g. payment-proofs/<user-id>/receipt.jpg
create policy "Avatars: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Avatars: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Avatars: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Proofs: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Proofs: view own" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

-- =========================================================
-- B. SKILL VERIFICATION REQUESTS (paid verification feature)
-- =========================================================
create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  proof_url text not null,          -- portfolio link or uploaded file path
  notes text,
  status text default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz default now()
);
alter table public.verification_requests enable row level security;
create policy "Submit own verification" on public.verification_requests
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "View own verification" on public.verification_requests
  for select to authenticated using (user_id = auth.uid());

-- =========================================================
-- C. PREMIUM PROMOTION
-- =========================================================
alter table public.profiles add column if not exists promoted_until timestamptz;

-- =========================================================
-- D. ADMIN FUNCTIONS (you run these in the SQL Editor only)
-- =========================================================
create or replace function public.admin_verify_user(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r verification_requests;
begin
  select * into r from verification_requests where id = p_request and status = 'pending';
  if not found then raise exception 'Request not found or already processed'; end if;
  update verification_requests set status = 'approved' where id = p_request;
  update profiles set is_verified = true where id = r.user_id;
end $$;

create or replace function public.admin_reject_payment(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update payments set status = 'rejected' where id = p_id and status = 'pending';
$$;

create or replace function public.admin_promote_user(p_user uuid, p_days int)
returns void language sql security definer set search_path = public as $$
  update profiles
  set promoted_until = greatest(now(), coalesce(promoted_until, now())) + (p_days || ' days')::interval
  where id = p_user;
$$;

revoke execute on function public.admin_verify_user(uuid) from public, anon, authenticated;
revoke execute on function public.admin_reject_payment(uuid) from public, anon, authenticated;
revoke execute on function public.admin_promote_user(uuid, int) from public, anon, authenticated;

-- =========================================================
-- E. MATCHING UPDATE: promoted and verified users rank higher
-- =========================================================
drop function if exists public.get_matches();
create or replace function public.get_matches()
returns table (
  match_id uuid, username text, full_name text, avatar_url text,
  avg_rating numeric, rating_count int, is_verified boolean, is_promoted boolean,
  they_offer_i_want int, i_offer_they_want int, is_mutual boolean
)
language sql stable set search_path = public as $$
  with their_offers as (
    select o.user_id, count(*)::int as c
    from user_skills o
    join user_skills w on w.skill_id = o.skill_id and w.type = 'want' and w.user_id = auth.uid()
    where o.type = 'offer' and o.user_id <> auth.uid()
    group by o.user_id
  ),
  my_offers as (
    select w.user_id, count(*)::int as c
    from user_skills w
    join user_skills o on o.skill_id = w.skill_id and o.type = 'offer' and o.user_id = auth.uid()
    where w.type = 'want' and w.user_id <> auth.uid()
    group by w.user_id
  )
  select p.id, p.username, p.full_name, p.avatar_url, p.avg_rating, p.rating_count,
         p.is_verified, coalesce(p.promoted_until > now(), false),
         coalesce(t.c,0), coalesce(m.c,0), (t.c is not null and m.c is not null)
  from profiles p
  left join their_offers t on t.user_id = p.id
  left join my_offers m on m.user_id = p.id
  where t.c is not null or m.c is not null
  order by (t.c is not null and m.c is not null) desc,
           coalesce(p.promoted_until > now(), false) desc,
           coalesce(t.c,0) + coalesce(m.c,0) desc,
           p.avg_rating desc;
$$;

-- =========================================================
-- F. ANALYTICS (funnel tracking)
-- =========================================================
create table public.analytics_events (
  id bigserial primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  event text not null,
  created_at timestamptz default now()
);
alter table public.analytics_events enable row level security;
create policy "Log own events" on public.analytics_events
  for insert to authenticated with check (user_id = auth.uid());

-- Automatic funnel events from database triggers
create or replace function public.track_exchange_events()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into analytics_events (user_id, event) values (new.sender_id, 'request_sent');
  elsif new.status = 'completed' and old.status <> 'completed' then
    insert into analytics_events (user_id, event) values (new.sender_id, 'exchange_completed'),
                                                          (new.receiver_id, 'exchange_completed');
  end if;
  return new;
end $$;
create trigger exchange_analytics after insert or update on public.exchange_requests
for each row execute function public.track_exchange_events();

create or replace function public.track_payment_approved()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status <> 'approved' then
    insert into analytics_events (user_id, event) values (new.user_id, 'paid');
  end if;
  return new;
end $$;
create trigger payment_analytics after update on public.payments
for each row execute function public.track_payment_approved();

-- =========================================================
-- G. SKILL LIST SAFETY: let users see how many offer/want each skill
-- =========================================================
create index if not exists idx_user_skills_lookup on public.user_skills (skill_id, type);
create index if not exists idx_exchange_participants on public.exchange_requests (sender_id, receiver_id);
create index if not exists idx_listings_skill on public.listings (skill_id) where is_active;