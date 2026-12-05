begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d0130000-0000-4000-8000-000000000001', 'dir-admin@example.test', '{}'),
  ('d0130000-0000-4000-8000-000000000002', 'dir-owner@example.test', '{"username":"tala_keeper"}'),
  ('d0130000-0000-4000-8000-000000000003', 'ferrytower-login@example.test', '{}');
insert into private.landlord_approvals (user_id) values
  ('d0130000-0000-4000-8000-000000000001'),
  ('d0130000-0000-4000-8000-000000000002'),
  ('d0130000-0000-4000-8000-000000000003');
insert into private.admins (user_id) values ('d0130000-0000-4000-8000-000000000001');
insert into public.landlord_profiles (user_id, display_name) values
  ('d0130000-0000-4000-8000-000000000002', 'Nilo Directorycheck'),
  ('d0130000-0000-4000-8000-000000000003', 'Port Directorycheck');

insert into public.listings (id, owner_id, title, address, latitude, longitude, status, is_taken) values
  ('d0131000-0000-4000-8000-000000000001', 'd0130000-0000-4000-8000-000000000002',
    'Dirmatch Copper Annex', 'Dirmatch Banaue, Ifugao', 16.9, 121, 'approved', true),
  ('d0131000-0000-4000-8000-000000000002', 'd0130000-0000-4000-8000-000000000002',
    'Dirmatch Moss Cabin', 'Dirmatch Sagada, Mountain Province', 17, 120.9, 'approved', false),
  ('d0131000-0000-4000-8000-000000000003', 'd0130000-0000-4000-8000-000000000003',
    'Dirmatch Bay House', 'Dirmatch Ragay, Camarines Sur', 13.8, 122.8, 'approved', false);

insert into auth.users (id, email)
select ('d0132000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'dirpagination-' || n || '@example.test'
from generate_series(1, 12) n;
insert into public.listings (id, owner_id, title, address, latitude, longitude, status)
select ('d0133000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'd0130000-0000-4000-8000-000000000002',
  'Listingpagination room ' || n, 'Sampleton', 14, 121, 'approved'
from generate_series(1, 12) n;

set local role anon;
select throws_ok($$select public.admin_users_page()$$, '42501', 'permission denied for function admin_users_page',
  'Guests cannot search accounts');
select throws_ok($$select public.admin_landlord_listings('d0130000-0000-4000-8000-000000000002')$$,
  '42501', 'permission denied for function admin_landlord_listings', 'Guests cannot use the managed listing search');

set local role authenticated;
set local request.jwt.claim.sub = 'd0130000-0000-4000-8000-000000000002';
select throws_ok($$select public.admin_users_page()$$, '42501', 'Admin access required.', 'Landlords cannot search accounts');
select throws_ok($$select public.admin_landlord_listings('d0130000-0000-4000-8000-000000000002')$$,
  '42501', 'Admin access required.', 'Landlords cannot use the managed listing search');

set local request.jwt.claim.sub = 'd0130000-0000-4000-8000-000000000001';
select is(public.admin_users_page(p_search => 'NILO directorycheck')->'items'->0->>'id',
  'd0130000-0000-4000-8000-000000000002', 'Search matches display names regardless of case');
select is(public.admin_users_page(p_search => 'tala_keeper')->'items'->0->>'id',
  'd0130000-0000-4000-8000-000000000002', 'Search matches a stored username');
select is(public.admin_users_page(p_search => 'ferrytower-login')->'items'->0->>'id',
  'd0130000-0000-4000-8000-000000000003', 'Search matches the sign-in email username');
select is(public.admin_users_page(p_search => 'Dirmatch Copper Annex')->'items'->0->>'id',
  'd0130000-0000-4000-8000-000000000002', 'Dorm names return their landlord');
select is(public.admin_users_page(p_search => 'Dirmatch Ragay')->'items'->0->>'id',
  'd0130000-0000-4000-8000-000000000003', 'Addresses return their landlord');
select is(jsonb_array_length(public.admin_users_page(p_search => 'Copper Sagada')->'items'), 0,
  'Dorm and place terms must match the same listing');
select is(public.admin_users_page(p_search => 'tala_keeper Dirmatch Banaue', p_taken => true)->'items'->0->>'id',
  'd0130000-0000-4000-8000-000000000002', 'Username, place and Taken filters can be combined');
select is(jsonb_array_length(public.admin_users_page(p_search => 'Dirmatch Copper', p_taken => false)->'items'), 0,
  'A different available listing cannot satisfy the availability filter');
select is(public.admin_landlord_listings('d0130000-0000-4000-8000-000000000002', p_search => 'Dirmatch', p_taken => false)
  ->'items'->0->>'id', 'd0131000-0000-4000-8000-000000000002', 'Landlord listings honor the Not taken filter');
select is(jsonb_array_length(public.admin_landlord_listings('d0130000-0000-4000-8000-000000000003', p_search => 'Dirmatch Copper')->'items'),
  0, 'The landlord profile search stays within that landlord');
select is(jsonb_array_length(public.admin_users_page(p_account_id => 'd0130000-0000-4000-8000-000000000002')->'items'),
  1, 'Opening a landlord requests just their account');
select is(jsonb_array_length(public.admin_users_page(p_search => 'dirpagination')->'items'), 10, 'Account search returns at most ten results');
select is(public.admin_users_page(p_search => 'dirpagination')->>'has_more', 'true', 'Account search signals another page');
select is(jsonb_array_length(public.admin_users_page(p_search => 'dirpagination', p_offset => 10)->'items'), 2,
  'Account search applies the offset after matching');
select is(jsonb_array_length(public.admin_landlord_listings('d0130000-0000-4000-8000-000000000002', p_search => 'listingpagination')->'items'),
  10, 'Landlord listing search returns at most ten results');
select is(jsonb_array_length(public.admin_landlord_listings('d0130000-0000-4000-8000-000000000002', 10, 'listingpagination')->'items'),
  2, 'Landlord listing search applies the offset after matching');

select * from finish();
rollback;
