begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(22);

insert into auth.users (id, email) values
  ('d0600000-0000-4000-8000-000000000001', 'privacy-admin@example.test'),
  ('d0600000-0000-4000-8000-000000000002', 'privacy-owner@example.test');
insert into private.admins (user_id) values ('d0600000-0000-4000-8000-000000000001');
insert into private.landlord_approvals (user_id) values ('d0600000-0000-4000-8000-000000000002');
insert into public.listings (id, owner_id, title, address, latitude, longitude, status) values
  ('d0600000-0000-4000-8000-000000000003', 'd0600000-0000-4000-8000-000000000002', 'Privacy test public room', 'Quezon City', 14, 121, 'approved'),
  ('d0600000-0000-4000-8000-000000000004', 'd0600000-0000-4000-8000-000000000002', 'Privacy test draft room', 'Quezon City', 14, 121, 'draft');

set local role anon;
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Privacy test')->'items'), 1,
  'A guest can find the published listing');
select is(jsonb_array_length(public.browse_listing_page(p_search => 'Privacy test',
  p_blocked_owners => array['d0600000-0000-4000-8000-000000000002']::uuid[])->'items'), 0,
  'Blocking a landlord excludes their listings before pagination');
select lives_ok($$select public.report_listing('d0600000-0000-4000-8000-000000000003', 'scam', 'Wrong address')$$,
  'Guests can report a published listing');
select throws_ok($$select public.report_listing('d0600000-0000-4000-8000-000000000004', 'scam', '')$$,
  '22023', 'This listing is unavailable.', 'Guests cannot report a draft');
select throws_ok($$select public.report_listing('d0600000-0000-4000-8000-000000000003', 'other', repeat('x', 501))$$,
  '22023', 'Choose a reason and keep the details within 500 characters.', 'Report detail length is checked by the database');
select throws_ok($$select public.admin_listing_reports()$$, '42501', null, 'Guests cannot read reports');
select throws_ok($$select public.begin_account_deletion('d0600000-0000-4000-8000-000000000002')$$,
  '42501', null, 'Guests cannot mark accounts for deletion');

set local role authenticated;
set local request.jwt.claim.sub = 'd0600000-0000-4000-8000-000000000002';
select throws_ok($$select public.admin_listing_reports()$$, '42501', 'Admin access required.', 'Landlords cannot read reports');
select throws_ok($$select public.begin_account_deletion('d0600000-0000-4000-8000-000000000001')$$,
  '42501', null, 'Landlords cannot mark other accounts for deletion');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('listing-photos',
  'd0600000-0000-4000-8000-000000000002/d0600000-0000-4000-8000-000000000003/room.jpg')$$,
  '42501', null, 'Photo uploads require agreement to the listing rules');
select lives_ok($$select public.accept_listing_rules()$$, 'Landlords can accept the rules');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('listing-photos',
  'd0600000-0000-4000-8000-000000000002/d0600000-0000-4000-8000-000000000003/room.jpg')$$,
  'Accepting the rules unlocks uploads to the landlord folder');

set local request.jwt.claim.sub = 'd0600000-0000-4000-8000-000000000001';
select is((select detail from public.admin_listing_reports()), 'Wrong address', 'Admins can see report details');
select lives_ok($$select public.resolve_listing_report(id) from public.admin_listing_reports()$$, 'Admins can resolve reports');
select is((select count(*) from public.admin_listing_reports()), 0::bigint, 'The queue shows only open reports');

set local role service_role;
select throws_ok($$select public.begin_account_deletion('d0600000-0000-4000-8000-000000000001')$$,
  '42501', 'Only landlord accounts can be deleted here.', 'Self-service deletion excludes admin accounts');
select lives_ok($$select public.begin_account_deletion('d0600000-0000-4000-8000-000000000002')$$,
  'The server can start deletion for a landlord');
select is((select count(*) from public.account_deletion_photo_paths('d0600000-0000-4000-8000-000000000002')),
  1::bigint, 'Deletion finds the photos in the landlord folder');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select count(*) from public.published_listings where id = 'd0600000-0000-4000-8000-000000000003'),
  0::bigint, 'Deletion hides the listing before removing photos');
set local role authenticated;
set local request.jwt.claim.sub = 'd0600000-0000-4000-8000-000000000002';
select throws_ok($$insert into storage.objects (bucket_id, name) values ('listing-photos',
  'd0600000-0000-4000-8000-000000000002/d0600000-0000-4000-8000-000000000003/new.jpg')$$,
  '42501', null, 'Landlords cannot upload again while deletion is in progress');

reset role;
select ok(exists (select 1 from cron.job where jobname = 'dormdito-privacy-retention' and active), 'Privacy retention runs on a schedule');
select ok(private.take_signal('privacy-test', 1) and not private.take_signal('privacy-test', 1), 'The server stops accepting events at the cap');

select * from finish();
rollback;
