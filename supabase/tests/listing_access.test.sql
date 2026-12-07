begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(51);
select set_config('silong.test.baseline_views', (select count(*) from private.listing_events where kind = 'view' and occurred_at >= now() - interval '30 days')::text, true);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'owner@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'other@example.test'),
  ('33333333-3333-4333-8333-333333333333', 'admin@example.test');
insert into private.landlord_approvals (user_id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333');
insert into private.admins (user_id) values ('33333333-3333-4333-8333-333333333333');
insert into storage.objects (bucket_id, name) values (
  'listing-photos', '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room.jpg'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
do $$ begin perform public.accept_listing_rules(); end $$;
select is(public.is_admin(), false, 'Public signups have no admin role');
select lives_ok($$
  insert into public.listings (id, title, address, latitude, longitude, photo_paths)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Campus room', '12 Campus Road', 14, 121,
    array['11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room.jpg'])
$$, 'Landlord can create a draft with their own photo');
select throws_ok($$
  update public.listings set status = 'approved' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
$$, '42501', null, 'Landlord cannot set approval directly');
select throws_ok($$
  select public.review_listing('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true)
$$, '42501', 'Admin access required.', 'Landlord cannot approve through RPC');
select throws_ok('select public.admin_overview()', '42501', 'Admin access required.', 'Landlords cannot read analytics');
select throws_ok($$select public.submit_listing('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$,
  'P0001', 'Add a public contact method to your landlord profile before submitting.', 'Submission requires profile contact details');
select lives_ok($$insert into public.landlord_profiles (display_name, instagram_url)
  values ('Campus landlord', 'https://instagram.com/campusroom')$$, 'Landlord can save allowed profile links');
select lives_ok($$select public.submit_listing('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$, 'Landlord can submit their draft');
select is((select status::text from public.listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'pending', 'Listing is awaiting review');
with changed as (
  update public.listings set title = 'Changed room' returning id
)
select is((select count(*) from changed), 0::bigint, 'Landlord cannot edit a pending listing');

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select is((select count(*) from public.listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'Second landlord cannot read a pending listing');
select is((select count(*) from storage.objects where bucket_id = 'listing-photos' and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room.jpg'), 0::bigint, 'Second landlord cannot read its photo');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select count(*) from public.listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'Visitor cannot read a pending listing');
select is((select count(*) from storage.objects where bucket_id = 'listing-photos' and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room.jpg'), 0::bigint, 'Visitor cannot read its photo');

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select is(public.is_admin(), true, 'Provisioned account is recognized as admin');
select is((select count(*) from storage.objects where bucket_id = 'listing-photos' and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room.jpg'), 1::bigint, 'Admin can review the photo');
select lives_ok($$select public.review_listing('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true)$$, 'Admin can approve the listing');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select count(*) from public.listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'Visitor can browse approved listing');
select is((select count(*) from storage.objects where bucket_id = 'listing-photos' and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room.jpg'), 1::bigint, 'Visitor can read its photo');
select lives_ok($$select public.record_listing_event('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'view')$$, 'Visitor can record a listing view');

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select is((public.admin_overview() -> 'events' ->> 'view')::bigint, current_setting('silong.test.baseline_views')::bigint + 1, 'Admin sees the recorded view');


select throws_ok($$select public.review_listing('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true)$$,
  'P0001', 'This listing has already left the review queue.', 'A completed review cannot be overwritten');

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
with changed as (
  update public.listings set title = 'Someone else edits the room' returning id
)
select is((select count(*) from changed), 0::bigint, 'Second landlord cannot edit a published listing they do not own');

set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
with changed as (update public.listings set title = 'Unreviewed title' returning id)
select is((select count(*) from changed), 0::bigint, 'Even the owner cannot overwrite approved content directly');
select lives_ok($$select public.submit_listing_revision('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"title":"Renovated campus room"}')$$,
  'Owner can submit a revision');
select is((public.listing_edit_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')->'proposal'->>'title'), 'Renovated campus room',
  'Owner sees the pending revision');
select throws_ok('select public.admin_users()', '42501', 'Admin access required.', 'Landlord cannot read private account data');
select is((public.landlord_insights()->'events'->>'view')::bigint, 1::bigint, 'Owner can see aggregate listing views');

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
select throws_ok($$select public.listing_edit_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')$$,
  '42501', 'Listing unavailable.', 'Other landlords cannot read the revision');
select is((public.landlord_insights()->'events'->>'view'), null, 'Other landlords cannot see these view counts');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select title from public.published_listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'Campus room', 'Guests still see the last approved version');
select is((select instagram_url from public.landlord_profiles where user_id = '11111111-1111-4111-8111-111111111111'), 'https://instagram.com/campusroom', 'Guests can see opted-in profile links');
select is((select facebook_url from public.landlord_profiles where user_id = '11111111-1111-4111-8111-111111111111'), '',
  'The landlord profile can leave Facebook blank');

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select is('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid = any(public.review_queue_ids()), true, 'An edit appears in the review queue');
select lives_ok($$select public.review_listing('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', false, 'Add another angle.')$$,
  'Admin can request changes');

set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select is((public.listing_edit_state('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')->>'feedback'), 'Add another angle.', 'Owner can see private reviewer feedback');
select lives_ok($$select public.submit_listing_revision('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"title":"Bright campus room"}')$$,
  'Owner can resubmit the rejected revision');

set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select throws_ok($$select public.review_submission('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true, '', '2000-01-01')$$,
  'P0001', 'This submission changed. Reopen it before recording a new decision.', 'Admin cannot approve a stale review');
select lives_ok($$select public.review_listing('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true)$$, 'Admin can approve the revised version');
select is((select title from public.published_listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'Bright campus room', 'Approval changes the public version');
select is((select count(*) from jsonb_array_elements(public.admin_users()) as users(account) where account->>'email' in ('owner@example.test','other@example.test','admin@example.test')), 3::bigint, 'Admin can see the registered accounts');
select lives_ok($$select public.set_listing_hidden('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true)$$, 'Admin can hide one listing');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select count(*) from public.published_listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'Hidden listing is removed from public browsing');
select is((select count(*) from storage.objects where bucket_id = 'listing-photos' and name = '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/room.jpg'), 0::bigint, 'Hidden listing photos are private');

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select lives_ok($$select public.set_listing_hidden('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', false)$$, 'Admin can restore a listing');
select lives_ok($$select public.set_landlord_active('11111111-1111-4111-8111-111111111111', false)$$, 'Admin can suspend a landlord');
select is((select count(*) from public.published_listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0::bigint, 'Suspended listings stay out of guest browsing even for admins');

set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
select is(public.account_is_active(), false, 'Suspended account cannot use landlord tools');
select throws_ok('select public.landlord_insights()', '42501', 'Landlord access required.', 'Suspended account cannot view insights');

set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
select lives_ok($$select public.set_landlord_active('11111111-1111-4111-8111-111111111111', true)$$, 'Admin can restore an account');
select is((select count(*) from public.published_listings where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1::bigint, 'Restoring the account restores eligible published listings');

select * from finish();
rollback;
