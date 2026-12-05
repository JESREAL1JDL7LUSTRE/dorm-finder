begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

insert into auth.users (id, email) values
  ('d1111111-1111-4111-8111-111111111111', 'availability-owner@example.test'),
  ('d2222222-2222-4222-8222-222222222222', 'availability-neighbor@example.test');
insert into private.landlord_approvals (user_id) values
  ('d1111111-1111-4111-8111-111111111111'),
  ('d2222222-2222-4222-8222-222222222222');

insert into public.listings (id, owner_id, title, address, latitude, longitude, updated_at, status) values
  ('d3333333-3333-4333-8333-000000000001', 'd1111111-1111-4111-8111-111111111111', 'Viewport test Cebu',
    'Cebu City', 10.30, 123.90, '2026-01-01 00:00:00+00', 'approved'),
  ('d3333333-3333-4333-8333-000000000002', 'd1111111-1111-4111-8111-111111111111', 'Viewport test Davao',
    'Davao City', 7.07, 125.61, '2026-01-01 00:00:00+00', 'approved'),
  ('d3333333-3333-4333-8333-000000000003', 'd1111111-1111-4111-8111-111111111111', 'Viewport test draft',
    'Cebu City', 10.31, 123.91, '2026-01-01 00:00:00+00', 'draft'),
  ('d3333333-3333-4333-8333-000000000004', 'd1111111-1111-4111-8111-111111111111', 'Viewport test wrapped east',
    'Sampleton', 0, 179, '2026-01-01 00:00:00+00', 'approved'),
  ('d3333333-3333-4333-8333-000000000005', 'd1111111-1111-4111-8111-111111111111', 'Viewport test wrapped west',
    'Sampleton', 0, -179, '2026-01-01 00:00:00+00', 'approved');

set local role anon;
select is(public.browse_listing_page(p_search => 'Viewport test',
  p_bounds => '{"south":10,"north":11,"west":123,"east":124}')->'items'->0->>'title',
  'Viewport test Cebu', 'Map returns listings inside the requested viewport');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Viewport test',
  p_bounds => '{"south":10,"north":11,"west":123,"east":124}')->'items'),
  1, 'Map excludes drafts and listings outside the viewport');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Viewport test',
  p_bounds => '{"south":-1,"north":1,"west":170,"east":-170}')->'items'),
  2, 'Map includes both sides of a viewport crossing the antimeridian');
select throws_ok($$select public.set_listing_taken('d3333333-3333-4333-8333-000000000001', true)$$,
  '42501', null, 'Guests cannot change availability');

set local role authenticated;
set local request.jwt.claim.sub = 'd2222222-2222-4222-8222-222222222222';
select throws_ok($$select public.set_listing_taken('d3333333-3333-4333-8333-000000000001', true)$$,
  '42501', 'Only your published listings can change availability.', 'Other landlords cannot mark a listing as taken');

set local request.jwt.claim.sub = 'd1111111-1111-4111-8111-111111111111';
select throws_ok($$select public.set_listing_taken('d3333333-3333-4333-8333-000000000003', true)$$,
  '42501', 'Only your published listings can change availability.', 'Landlords mark availability on published listings');
select lives_ok($$select public.set_listing_taken('d3333333-3333-4333-8333-000000000001', true)$$,
  'Owner can mark a published listing as taken');
select is((select updated_at from public.listings where id = 'd3333333-3333-4333-8333-000000000001'),
  '2026-01-01 00:00:00+00'::timestamptz, 'Availability does not alter the moderated edit version');

set local role anon;
select is(public.browse_listing_page(p_search => 'Viewport test Cebu')->'items'->0->>'is_taken',
  'true', 'Guest map and search results include the taken status');
set local role authenticated;
select lives_ok($$select public.set_listing_taken('d3333333-3333-4333-8333-000000000001', false)$$,
  'Owner can mark the listing available again');

select * from finish();
rollback;
