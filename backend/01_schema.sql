-- TABLES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text,
  bio text,
  avatar_url text,
  city text,
  is_verified boolean default false,
  membership_status text default 'trial'
    check (membership_status in ('trial','active','expired')),
  membership_expires_at timestamptz,
  trial_ends_at timestamptz default (now() + interval '14 days'),
  avg_rating numeric(3,2) default 0,
  rating_count int default 0,
  created_at timestamptz default now()
);

create table public.skills (
  id serial primary key,
  name text unique not null,
  category text
);

create table public.user_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id int not null references public.skills(id),
  type text not null check (type in ('offer','want')),
  level text,
  description text,
  unique (user_id, skill_id, type)
);

-- AUTO-CREATE PROFILE ON SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- SECURITY (ROW LEVEL SECURITY)
alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.user_skills enable row level security;

create policy "Logged-in users can view profiles"
  on public.profiles for select to authenticated using (true);
create policy "Users update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "Logged-in users can view skills"
  on public.skills for select to authenticated using (true);

create policy "Logged-in users can view user_skills"
  on public.user_skills for select to authenticated using (true);
create policy "Users add own skills"
  on public.user_skills for insert to authenticated
  with check (auth.uid() = user_id);
create policy "Users edit own skills"
  on public.user_skills for update to authenticated
  using (auth.uid() = user_id);
create policy "Users delete own skills"
  on public.user_skills for delete to authenticated
  using (auth.uid() = user_id);

-- PREVENT USERS FROM GIVING THEMSELVES MEMBERSHIP OR RATINGS
revoke update on public.profiles from authenticated;
grant update (username, full_name, bio, avatar_url, city)
  on public.profiles to authenticated;

-- SEED SKILLS
insert into public.skills (name, category) values
  ('Graphic Design','Design'), ('Logo Design','Design'),
  ('Video Editing','Video'), ('Photography','Visual'),
  ('Content Writing','Writing'), ('Tutoring','Education'),
  ('Web Development','Tech'), ('Social Media Management','Marketing'),
  ('Voiceover','Audio'), ('Translation','Writing');