do $$
declare
  a uuid; b uuid; c uuid;
  la1 uuid; la2 uuid; la3 uuid; la4 uuid;
  lb1 uuid; lc1 uuid;
  e1 uuid; e2 uuid; e3 uuid; e4 uuid; e5 uuid; e6 uuid;
begin
  select id into a from auth.users where email = 'alice@test.com';
  select id into b from auth.users where email = 'bob@test.com';
  select id into c from auth.users where email = 'carol@test.com';
  if a is null or b is null or c is null then
    raise exception 'Create alice, bob and carol in Authentication first';
  end if;

  -- 1. ALICE'S PROFILE
  update profiles set
    full_name = 'Alice Khan',
    username = 'alice_designs',
    bio = 'Graphic designer and Instagram creator based in Islamabad. I design logos and social content, and I am looking for video editing and photography help.',
    city = 'Islamabad',
    avatar_url = 'https://api.dicebear.com/7.x/initials/svg?seed=Alice%20Khan',
    is_verified = true
  where id = a;

  -- 2. ALICE'S SKILLS
  insert into user_skills (user_id, skill_id, type, level, description)
  select a, s.id, v.type, v.level, v.descr
  from (values
    ('Graphic Design','offer','advanced','Posters, social posts and brand kits'),
    ('Logo Design','offer','advanced','Minimal logos with 2 revisions'),
    ('Social Media Management','offer','intermediate','Instagram and TikTok content calendars'),
    ('Video Editing','want','beginner','Need reels and short videos edited'),
    ('Photography','want','beginner','Product and portrait photos for my portfolio'),
    ('Content Writing','want','intermediate','Help with captions and blog posts')
  ) as v(skill, type, level, descr)
  join skills s on s.name = v.skill
  on conflict (user_id, skill_id, type)
  do update set level = excluded.level, description = excluded.description;

  -- 3. LISTINGS (Alice, plus the base listing for Bob and Carol)
  insert into listings (user_id, skill_id, title, description, portfolio_url)
  select u.id, s.id, v.title, v.descr, v.url
  from (values
    ('alice@test.com','Graphic Design','I will design your logo','1 logo, 2 revisions','https://example.com/alice-portfolio'),
    ('alice@test.com','Graphic Design','Instagram post pack (5 designs)','5 branded posts in Canva or Figma, delivered in 5 days','https://example.com/alice-portfolio'),
    ('alice@test.com','Logo Design','Brand kit: logo, colors and fonts','Complete starter brand kit for a small business or creator','https://example.com/alice-portfolio'),
    ('alice@test.com','Social Media Management','1 month content calendar','30 days of post ideas, captions and hashtags',null),
    ('bob@test.com','Video Editing','I will edit your reels','3 reels, 2 revisions','https://example.com/bob-reel'),
    ('carol@test.com','Photography','Portrait photo session','1 hour shoot, 10 edited photos','https://example.com/carol-shots')
  ) as v(email, skill, title, descr, url)
  join auth.users u on u.email = v.email
  join skills s on s.name = v.skill
  where not exists (
    select 1 from listings l where l.user_id = u.id and l.title = v.title
  );

  select id into la1 from listings where user_id = a and title = 'I will design your logo' limit 1;
  select id into la2 from listings where user_id = a and title = 'Instagram post pack (5 designs)' limit 1;
  select id into la3 from listings where user_id = a and title = 'Brand kit: logo, colors and fonts' limit 1;
  select id into la4 from listings where user_id = a and title = '1 month content calendar' limit 1;
  select id into lb1 from listings where user_id = b and title = 'I will edit your reels' limit 1;
  select id into lc1 from listings where user_id = c and title = 'Portrait photo session' limit 1;

  -- 4. EXCHANGES, MESSAGES, RATINGS (created only once)
  if exists (select 1 from exchange_requests
             where terms_text = '1 logo for 3 edited reels, 7 days, 2 revisions each') then
    raise notice 'Exchanges already seeded, skipping';
    return;
  end if;

  -- Completed: Alice and Bob
  insert into exchange_requests (sender_id, receiver_id, offered_listing_id, requested_listing_id,
    terms_text, last_edited_by, status, sender_confirmed, receiver_confirmed, created_at, updated_at)
  values (a, b, la1, lb1, '1 logo for 3 edited reels, 7 days, 2 revisions each', a,
    'completed', true, true, now() - interval '20 days', now() - interval '10 days')
  returning id into e1;

  -- Pending: Bob asks Alice (Alice can accept, counter or decline)
  insert into exchange_requests (sender_id, receiver_id, offered_listing_id, requested_listing_id,
    terms_text, last_edited_by, status, created_at, updated_at)
  values (b, a, lb1, la2, '2 short reels in exchange for a 5-post Instagram pack, 10 days', b,
    'pending', now() - interval '2 days', now() - interval '2 days')
  returning id into e2;

  -- Countered: Alice proposed, Carol changed the terms (Alice can accept or counter)
  insert into exchange_requests (sender_id, receiver_id, offered_listing_id, requested_listing_id,
    terms_text, last_edited_by, status, created_at, updated_at)
  values (a, c, la3, lc1, 'Brand kit (logo, colors, fonts) for a 1 hour portrait shoot with 15 edited photos, 10 days', c,
    'countered', now() - interval '4 days', now() - interval '1 day')
  returning id into e3;

  -- Accepted: Carol already delivered, Alice still has to confirm completion
  insert into exchange_requests (sender_id, receiver_id, offered_listing_id, requested_listing_id,
    terms_text, last_edited_by, status, sender_confirmed, receiver_confirmed, created_at, updated_at)
  values (c, a, lc1, la4, 'Product photo session in exchange for a 1 month content calendar', c,
    'accepted', true, false, now() - interval '7 days', now() - interval '3 days')
  returning id into e4;

  -- Declined: Bob turned down Alice's offer
  insert into exchange_requests (sender_id, receiver_id, offered_listing_id, requested_listing_id,
    terms_text, last_edited_by, status, created_at, updated_at)
  values (a, b, la2, lb1, '1 Instagram pack for 1 reel, 3 days', a,
    'declined', now() - interval '15 days', now() - interval '14 days')
  returning id into e5;

  -- Completed (older): Carol and Alice
  insert into exchange_requests (sender_id, receiver_id, offered_listing_id, requested_listing_id,
    terms_text, last_edited_by, status, sender_confirmed, receiver_confirmed, created_at, updated_at)
  values (c, a, lc1, la1, 'Headshot session for a simple logo, 5 days', c,
    'completed', true, true, now() - interval '40 days', now() - interval '33 days')
  returning id into e6;

  -- Chat messages
  insert into messages (exchange_id, sender_id, body, created_at) values
    (e1, a, 'Hey Bob! Excited to swap. Can you send me the raw clips when you are ready?', now() - interval '20 days'),
    (e1, b, 'Sure Alice, sending the files tonight. What style do you want for the logo?', now() - interval '20 days' + interval '1 hour'),
    (e1, a, 'Clean and minimal, dark blue if possible.', now() - interval '19 days'),
    (e1, b, 'Perfect, reels are done. Check your inbox!', now() - interval '11 days'),
    (e2, b, 'Hi Alice, I loved your Instagram pack. Would you swap it for two reels?', now() - interval '2 days'),
    (e3, a, 'Hi Carol, I can make you a full brand kit for a portrait session.', now() - interval '4 days'),
    (e3, c, 'Sounds great, I changed the terms a bit to include 15 edited photos.', now() - interval '1 day'),
    (e4, c, 'Photos are delivered, check your email! Let me know when you confirm.', now() - interval '3 days'),
    (e4, a, 'They look amazing, I will confirm today and send the calendar.', now() - interval '2 days');

  -- Ratings (the trigger updates avg_rating and rating_count on the profiles)
  insert into ratings (exchange_id, rater_id, ratee_id, score, comment) values
    (e1, a, b, 5, 'Bob edited my reels fast and nailed the style.'),
    (e1, b, a, 5, 'Alice delivered exactly the logo I imagined. Very professional.'),
    (e6, c, a, 4, 'Great design, delivered a day late but worth it.'),
    (e6, a, c, 5, 'Carol took stunning photos and was easy to work with.');
end $$;