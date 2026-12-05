begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

insert into auth.users (id, email) values
  ('e0160000-0000-4000-8000-000000000001', 'approval-admin@example.test'),
  ('e0160000-0000-4000-8000-000000000002', 'approval-landlord@example.test');
insert into private.admins (user_id) values ('e0160000-0000-4000-8000-000000000001');

set local role authenticated;
set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000002';
select is(public.account_access_status(), 'pending', 'New landlord starts pending');
select is(public.account_is_active(), false, 'Pending landlord lacks workspace access');
select throws_ok($$
  insert into public.listings (title, address, latitude, longitude)
  values ('Approval test room', '12 Campus Road', 14, 121)
$$, '42501', null, 'Pending landlord cannot create a draft');
select throws_ok($$
  insert into public.landlord_profiles (display_name) values ('Pending landlord')
$$, '42501', null, 'Pending landlord cannot edit their public profile');
select throws_ok($$
  select public.approve_landlord('e0160000-0000-4000-8000-000000000002')
$$, '42501', 'Admin access required.', 'Landlord cannot approve their own account');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000001';
select is(public.admin_users_page(p_account_id => 'e0160000-0000-4000-8000-000000000002')
  #>> '{items,0,pending_approval}', 'true', 'Pending status appears in the admin directory');
select lives_ok($$
  select public.approve_landlord('e0160000-0000-4000-8000-000000000002')
$$, 'Admin can approve a pending account');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000002';
select is(public.account_access_status(), 'active', 'Approval takes effect in an existing session');
select lives_ok($$
  insert into public.listings (title, address, latitude, longitude)
  values ('Approval test room', '12 Campus Road', 14, 121)
$$, 'Approved landlord can create a draft');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000001';
select public.set_landlord_active('e0160000-0000-4000-8000-000000000002', false);
select lives_ok($$
  select public.approve_landlord('e0160000-0000-4000-8000-000000000002')
$$, 'Retrying approval is safe');

set local request.jwt.claim.sub = 'e0160000-0000-4000-8000-000000000002';
select is(public.account_access_status(), 'deactivated', 'A repeated approval preserves deactivation');

select * from finish();
rollback;
