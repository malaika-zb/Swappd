grant usage on schema public to authenticated;

-- profiles: read all, but update ONLY safe columns (keeps membership protected)
grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (username, full_name, bio, avatar_url, city) on public.profiles to authenticated;

grant select on public.skills to authenticated;
grant select, insert, update, delete on public.user_skills to authenticated;
grant select, insert, update, delete on public.listings to authenticated;
grant select on public.exchange_requests to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert on public.ratings to authenticated;
grant select, insert on public.reports to authenticated;
grant select, insert on public.payments to authenticated;
grant select on public.referrals to authenticated;
grant select, insert on public.verification_requests to authenticated;
grant insert on public.analytics_events to authenticated;

grant usage, select on all sequences in schema public to authenticated;