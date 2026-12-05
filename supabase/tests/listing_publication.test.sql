begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(22);

insert into auth.users (id, email) values
  ('c1111111-1111-4111-8111-111111111111', 'publication-owner@example.test'),
  ('c2222222-2222-4222-8222-222222222222', 'publication-admin@example.test');
insert into private.landlord_approvals (user_id) values
  ('c1111111-1111-4111-8111-111111111111'),
  ('c2222222-2222-4222-8222-222222222222');
insert into private.admins (user_id) values ('c2222222-2222-4222-8222-222222222222');
insert into public.landlord_profiles (user_id, public_email)
values ('c1111111-1111-4111-8111-111111111111', 'publication-owner@example.test');

insert into public.listings (id, owner_id, title, address, latitude, longitude, created_at, photo_paths, status)
values
  ('c3333333-3333-4333-8333-000000000001', 'c1111111-1111-4111-8111-111111111111',
    'Publication test older room', 'Sampleton', 14, 121, now() - interval '168 hours 1 second', '{}', 'approved'),
  ('c3333333-3333-4333-8333-000000000002', 'c1111111-1111-4111-8111-111111111111',
    'Publication test boundary room', 'Sampleton', 14, 121, now() - interval '168 hours', '{}', 'approved'),
  ('c3333333-3333-4333-8333-000000000003', 'c1111111-1111-4111-8111-111111111111',
    'Publication test pending room', 'Sampleton', 14, 121, now() - interval '30 days',
    array['c1111111-1111-4111-8111-111111111111/c3333333-3333-4333-8333-000000000003/room.jpg'], 'pending');
insert into storage.objects (bucket_id, name) values (
  'listing-photos', 'c1111111-1111-4111-8111-111111111111/c3333333-3333-4333-8333-000000000003/room.jpg'
);
update public.listings set description = 'Recently updated copy'
where id = 'c3333333-3333-4333-8333-000000000001';

set local role anon;
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Publication test', p_collection => 'recent')->'items'),
  1, 'Latest filters by publication time, including exactly seven days ago');
select is(public.browse_listing_page(p_search => 'Publication test', p_collection => 'recent')->'items'->0->>'title',
  'Publication test boundary room', 'Editing an older published listing does not renew its spot in Latest');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Publication test', p_collection => 'featured')->'items'),
  0, 'Published listings are not featured automatically');

set local role authenticated;
set local request.jwt.claim.sub = 'c1111111-1111-4111-8111-111111111111';
select throws_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000001', true)$$,
  '42501', 'Admin access required.', 'Landlords cannot curate Featured');

set local request.jwt.claim.sub = 'c2222222-2222-4222-8222-222222222222';
select throws_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000003', true)$$,
  'P0001', 'Choose a visible, published listing to feature.', 'Admins cannot feature pending listings');
select lives_ok($$select public.review_listing('c3333333-3333-4333-8333-000000000003', true)$$,
  'Admin can approve a previously created draft');
select is(public.browse_listing_page(p_search => 'Publication test', p_collection => 'recent')->'items'->0->>'id',
  'c3333333-3333-4333-8333-000000000003', 'An old draft becomes the newest listing when approved');
select lives_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000001', true)$$,
  'Admin can select an older published listing for Featured');
select is((select featured_until from public.listings where id = 'c3333333-3333-4333-8333-000000000001'),
  now() + interval '168 hours', 'Existing clients feature for seven days by default');
select lives_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000001', true, 3)$$,
  'Admin can change a featured listing duration');
select is((select featured_until from public.listings where id = 'c3333333-3333-4333-8333-000000000001'),
  now() + interval '72 hours', 'The new duration starts when saved');
select throws_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000001', true, 0)$$,
  '22023', 'Enter a duration from 1 to 365 days.', 'Admin cannot feature for zero days');
select throws_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000001', true, 366)$$,
  '22023', 'Enter a duration from 1 to 365 days.', 'Admin cannot feature past the duration limit');

set local role anon;
select is(public.browse_listing_page(p_search => 'Publication test', p_collection => 'featured')->'items'->0->>'title',
  'Publication test older room', 'Guests see the chosen listing in Featured regardless of publication date');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Publication test', p_collection => 'recent')->'items'),
  2, 'Selecting Featured does not change Latest eligibility');

set local role authenticated;
select lives_ok($$select public.set_listing_hidden('c3333333-3333-4333-8333-000000000001', true)$$,
  'Admin can hide a featured listing');
set local role anon;
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Publication test', p_collection => 'featured')->'items'),
  0, 'Hidden listings disappear from Featured');
set local role authenticated;
select lives_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000001', false)$$,
  'Admin can remove a hidden listing from Featured');
select ok((select featured_at is null and featured_until is null from public.listings
  where id = 'c3333333-3333-4333-8333-000000000001'), 'Removing a listing clears its feature period');
select lives_ok($$select public.set_listing_featured('c3333333-3333-4333-8333-000000000002', true, 1)$$,
  'Admin can feature another listing for one day');

reset role;
update public.listings set featured_at = now() - interval '24 hours', featured_until = now()
where id = 'c3333333-3333-4333-8333-000000000002';
set local role anon;
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Publication test boundary', p_collection => 'featured')->'items'),
  0, 'A listing drops out of Featured at the exact expiration time');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Publication test boundary')->'items'),
  1, 'An expired feature stays visible in regular browsing');

select * from finish();
rollback;
