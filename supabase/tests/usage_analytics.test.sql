begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

insert into auth.users (id, email) values
  ('d0120000-0000-4000-8000-000000000001', 'usage-admin@example.test'),
  ('d0120000-0000-4000-8000-000000000002', 'usage-owner@example.test');
insert into private.admins (user_id) values ('d0120000-0000-4000-8000-000000000001');
insert into private.landlord_approvals (user_id) values ('d0120000-0000-4000-8000-000000000002');
insert into public.listings (id, owner_id, title, address, latitude, longitude, photo_paths, status)
values ('d0120000-0000-4000-8000-000000000003', 'd0120000-0000-4000-8000-000000000002',
  'Usage test listing', 'Sampleton', 14, 121, '{}', 'approved');

set local request.jwt.claim.sub = 'd0120000-0000-4000-8000-000000000001';
create temporary table usage_before on commit drop as select public.admin_usage('7d') as report, public.admin_usage('all') as all_report;
grant select on usage_before to authenticated;
select ok(not has_table_privilege('anon', 'private.app_opens', 'select'), 'Guests cannot read raw app opens');

set local role anon;
select throws_ok($$select public.admin_usage('7d')$$, '42501', 'permission denied for function admin_usage',
  'Guests cannot read usage reports');
select lives_ok($$select public.record_app_open('d0121000-0000-4000-8000-000000000001', 'd0122000-0000-4000-8000-000000000001')$$,
  'A guest can record an app open');
select lives_ok($$select public.record_app_open('d0121000-0000-4000-8000-000000000001', 'd0122000-0000-4000-8000-000000000001')$$,
  'Retrying the same open is safe');
select lives_ok($$select public.record_app_open('d0121000-0000-4000-8000-000000000002', 'd0122000-0000-4000-8000-000000000001')$$,
  'A second open from the same installation can be recorded');
select lives_ok($$select public.record_app_open('d0121000-0000-4000-8000-000000000003', 'd0122000-0000-4000-8000-000000000002')$$,
  'Another installation can report an open');
select lives_ok($$select public.record_listing_event('d0120000-0000-4000-8000-000000000003', 'view')$$,
  'Opening a listing records a separate view');

set local role authenticated;
set local request.jwt.claim.sub = 'd0120000-0000-4000-8000-000000000002';
select throws_ok($$select public.admin_usage('7d')$$, '42501', 'Admin access required.', 'Landlords cannot read usage reports');

reset role;
insert into private.app_opens (id, installation_id, occurred_at) values
  ('d0121000-0000-4000-8000-000000000004', 'd0122000-0000-4000-8000-000000000001', now() - interval '24 hours'),
  ('d0121000-0000-4000-8000-000000000005', 'd0122000-0000-4000-8000-000000000003', now() - interval '192 hours'),
  ('d0121000-0000-4000-8000-000000000006', 'd0122000-0000-4000-8000-000000000003', now() - interval '240 days');
insert into private.listing_events (listing_id, kind, occurred_at) values
  ('d0120000-0000-4000-8000-000000000003', 'view', now() - interval '192 hours'),
  ('d0120000-0000-4000-8000-000000000003', 'view', now() - interval '241 days'),
  ('d0120000-0000-4000-8000-000000000003', 'contact', now());

set local role authenticated;
set local request.jwt.claim.sub = 'd0120000-0000-4000-8000-000000000001';
select throws_ok($$select public.admin_usage('max')$$, '22023', 'Choose a supported analytics range.',
  'Analytics only accepts supported date ranges');
select is((public.admin_usage('7d')->'totals'->>'app_opens')::integer - (report->'totals'->>'app_opens')::integer,
  4, 'Totals include distinct open events in the selected range') from usage_before;
select is((public.admin_usage('7d')->'totals'->>'active_devices')::integer - (report->'totals'->>'active_devices')::integer,
  2, 'Returning to the app increases opens without increasing distinct devices') from usage_before;
select is((public.admin_usage('7d')->'totals'->>'listing_views')::integer - (report->'totals'->>'listing_views')::integer,
  1, 'Listing views count detail opens separately from app opens and contact actions') from usage_before;
select is((select sum((point->>'active_devices')::integer) from jsonb_array_elements(public.admin_usage('7d')->'points') point) -
  (select sum((point->>'active_devices')::integer) from jsonb_array_elements(report->'points') point),
  3::bigint, 'Each daily bucket counts devices active on that day') from usage_before;
select is(jsonb_array_length(public.admin_usage('24h')->'points'), 25, 'The last 24 hours includes both partial hourly buckets');
select is((public.admin_usage('all')->'totals'->>'app_opens')::integer - (all_report->'totals'->>'app_opens')::integer,
  6, 'All time includes recorded opens older than 90 days') from usage_before;
select is((public.admin_usage('all')->'totals'->>'active_devices')::integer - (all_report->'totals'->>'active_devices')::integer,
  3, 'All time deduplicates devices across the entire history') from usage_before;
select is((public.admin_usage('all')->'totals'->>'listing_views')::integer - (all_report->'totals'->>'listing_views')::integer,
  3, 'All time includes older listing views') from usage_before;
select ok(public.admin_usage('all')->>'bucket' in ('month', 'year'), 'Longer history uses wider chart intervals');

select * from finish();
rollback;
