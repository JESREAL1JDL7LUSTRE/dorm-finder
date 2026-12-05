begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(15);

insert into auth.users (id, email) values
  ('b1111111-1111-4111-8111-111111111111', 'paging-owner@example.test'),
  ('b2222222-2222-4222-8222-222222222222', 'paging-admin@example.test');
insert into private.landlord_approvals (user_id) values
  ('b1111111-1111-4111-8111-111111111111'),
  ('b2222222-2222-4222-8222-222222222222');
insert into private.admins (user_id) values ('b2222222-2222-4222-8222-222222222222');

insert into public.listings (id, owner_id, title, address, latitude, longitude, monthly_rent, status, hidden_at, updated_at)
select ('b3333333-3333-4333-8333-' || lpad(n::text, 12, '0'))::uuid,
  'b1111111-1111-4111-8111-111111111111',
  'Pagination room ' || n, 'Sampleton', 14 + n / 1000.0, 121,
  case when n <> 12 then n * 1000 end,
  case when n <= 13 then 'approved'::public.listing_status else 'pending'::public.listing_status end,
  case when n = 13 then now() end,
  now() + interval '1 minute'
from generate_series(1, 25) as n;

insert into private.listing_revisions
select * from public.listings where id = 'b3333333-3333-4333-8333-000000000001';
update private.listing_revisions set updated_at = now() + interval '2 minutes'
where id = 'b3333333-3333-4333-8333-000000000001';

set local role anon;
select is(jsonb_array_length(public.browse_listing_page(p_search => 'PAGINATION Sampleton')->'items'), 10,
  'Browse returns at most ten public listings');
select is(public.browse_listing_page(p_search => 'Pagination room')->>'has_more', 'true', 'Browse reports a follow-up page');
select is(jsonb_array_length(public.browse_listing_page(10, 'Pagination room')->'items'), 2,
  'The second page excludes pending and hidden listings');
select is(public.browse_listing_page(10, 'Pagination room')->>'has_more', 'false', 'No next page at the end');
select is(public.browse_listing_page(10, 'Pagination room')->'items'->0->>'title', 'Pagination room 11',
  'Listing IDs break ties across pages');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Pagination room', p_min_rent => 10000, p_max_rent => 11000)->'items'), 2,
  'Budget bounds filter the full set before paging and include both endpoints');
select is(public.browse_listing_page(p_search => 'Pagination room', p_order => 'price_desc')->'items'->0->>'title', 'Pagination room 11',
  'Price order sorts across pages and puts unknown rent last');
select is(public.browse_listing_page(p_search => 'Pagination room', p_latitude => 14.012, p_longitude => 121)->'items'->0->>'title',
  'Pagination room 12', 'Nearest sorting runs before paging');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Pagination room %')->'items'), 0, 'Percent is a literal search term');
select throws_ok('select public.review_listing_page()', '42501', null, 'Anonymous users cannot read review pages');

set local role authenticated;
set local request.jwt.claim.sub = 'b1111111-1111-4111-8111-111111111111';
select throws_ok('select public.review_listing_page()', '42501', 'Admin access required.', 'Landlords cannot read review pages');
select is(public.pending_edits_for_page(array['b3333333-3333-4333-8333-000000000001'::uuid]),
  array['b3333333-3333-4333-8333-000000000001'::uuid], 'A landlord can see pending edits for their requested listing');
set local request.jwt.claim.sub = 'b2222222-2222-4222-8222-222222222222';
select is(jsonb_array_length(public.review_listing_page()->'items'), 10, 'Review returns ten submissions at a time');
select is(public.review_listing_page()->>'has_more', 'true', 'Review reports more submissions');
select is(public.review_listing_page()->'items'->0->>'pendingEdit', 'true', 'The most recent proposed edit is first and flagged');

select * from finish();
rollback;
