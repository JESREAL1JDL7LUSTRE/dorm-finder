begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(19);

insert into auth.users (id, email) values
  ('e0160000-0000-4000-8000-000000000001', 'approval-admin@example.test'),
  ('e0160000-0000-4000-8000-000000000002', 'approval-landlord@example.test');
insert into private.admins (user_id) values ('e0160000-0000-4000-8000-000000000001');

set local role authenticated;
set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000002';
do $$ begin perform public.accept_listing_rules(); end $$;
select is(public.account_access_status(), 'pending', 'New landlord starts pending');
select is(public.account_is_active(), false, 'Pending landlord lacks full workspace access');
select lives_ok($$
  insert into storage.objects (bucket_id, name) values (
    'listing-photos', 'e0160000-0000-4000-8000-000000000002/e0160000-0000-4000-8000-000000000003/room.jpg'
  )
$$, 'Pending landlord can attach a photo in their own folder');
select lives_ok($$
  insert into public.landlord_profiles (display_name, public_email)
  values ('Pending landlord', 'approval-landlord@example.test')
$$, 'Pending landlord can add a contact method');
select lives_ok($$
  insert into public.listings (id, title, address, latitude, longitude, photo_paths)
  values ('e0160000-0000-4000-8000-000000000003', 'Approval test room', '12 Campus Road', 14, 121,
    array['e0160000-0000-4000-8000-000000000002/e0160000-0000-4000-8000-000000000003/room.jpg'])
$$, 'Pending landlord can create a verification draft');
select throws_ok($$
  insert into public.listings (title, address, latitude, longitude)
  values ('Second test room', '12 Campus Road', 14, 121)
$$, 'P0001', 'You can add one listing before account approval.', 'Pending landlord cannot create a second draft');
select throws_ok($$
  select public.approve_landlord('e0160000-0000-4000-8000-000000000002')
$$, '42501', 'Admin access required.', 'Landlord cannot approve their own account');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000001';
select is(public.admin_users_page(p_account_id => 'e0160000-0000-4000-8000-000000000002')
  #>> '{items,0,pending_approval}', 'true', 'Pending status appears in the admin directory');
select throws_ok($$
  select public.approve_landlord('e0160000-0000-4000-8000-000000000002')
$$, 'P0001', 'Approve a verification listing before approving this account.', 'Admin cannot approve an account from its draft');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000002';
select lives_ok($$
  select public.submit_listing('e0160000-0000-4000-8000-000000000003')
$$, 'Pending landlord can submit the draft for review');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000001';
select lives_ok($$
  select public.review_listing('e0160000-0000-4000-8000-000000000003', true)
$$, 'Admin can approve the verification listing');
select is(public.admin_users_page(p_account_id => 'e0160000-0000-4000-8000-000000000002')
  #>> '{items,0,has_verified_listing}', 'true', 'Admin directory shows the account can be approved');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select count(*) from public.published_listings where id = 'e0160000-0000-4000-8000-000000000003'),
  0::bigint, 'Approved verification listing remains private until account approval');

set local role authenticated;
set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000001';
select lives_ok($$
  select public.approve_landlord('e0160000-0000-4000-8000-000000000002')
$$, 'Admin can approve an account with a verified listing');

set local role anon;
set local request.jwt.claim.sub = '';
select is((select count(*) from public.published_listings where id = 'e0160000-0000-4000-8000-000000000003'),
  1::bigint, 'Verification listing becomes public once the account is approved');

set local role authenticated;
set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000002';
select is(public.account_access_status(), 'active', 'Approval takes effect in an existing session');
select lives_ok($$
  insert into public.listings (title, address, latitude, longitude)
  values ('Second test room', '12 Campus Road', 14, 121)
$$, 'Approved landlord can create another draft');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000001';
select public.set_landlord_active('e0160000-0000-4000-8000-000000000002', false);
select lives_ok($$
  select public.approve_landlord('e0160000-0000-4000-8000-000000000002')
$$, 'Retrying approval is safe');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000002';
select is(public.account_access_status(), 'deactivated', 'A repeated approval preserves deactivation');

select * from finish();
rollback;
