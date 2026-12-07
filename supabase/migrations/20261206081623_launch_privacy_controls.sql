begin;

create table private.account_deletions (
  user_id uuid primary key references auth.users on delete cascade
);
alter table private.account_deletions enable row level security;
revoke all on private.account_deletions from public, anon, authenticated;

create or replace function private.landlord_active(account_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select (
    exists (select 1 from private.landlord_approvals where user_id = account_id)
    or exists (select 1 from private.admins where user_id = account_id)
  ) and not exists (select 1 from private.suspended_landlords where user_id = account_id)
    and not exists (select 1 from private.account_deletions where user_id = account_id)
$$;

create or replace function private.can_manage_verification_listing() returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.account_access_status() in ('active', 'pending')
    and not exists (select 1 from private.account_deletions where user_id = auth.uid())
$$;

create function public.begin_account_deletion(p_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from auth.users where id = p_user and not is_anonymous for update;
  if not found or exists (select 1 from private.admins where user_id = p_user) then
    raise exception 'Only landlord accounts can be deleted here.' using errcode = '42501';
  end if;
  insert into private.account_deletions (user_id) values (p_user) on conflict do nothing;
end;
$$;

create function public.account_deletion_photo_paths(p_user uuid) returns setof text
language sql stable security definer set search_path = ''
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'listing-photos' and (
    o.owner_id = p_user::text or starts_with(o.name, p_user::text || '/')
  ) and exists (select 1 from private.account_deletions where user_id = p_user)
  order by o.name limit 100
$$;

revoke execute on function public.begin_account_deletion(uuid), public.account_deletion_photo_paths(uuid)
  from public, anon, authenticated;
grant execute on function public.begin_account_deletion(uuid), public.account_deletion_photo_paths(uuid) to service_role;

create table private.listing_rules_acceptances (
  user_id uuid primary key references auth.users on delete cascade,
  accepted_at timestamptz not null default now()
);
alter table private.listing_rules_acceptances enable row level security;
revoke all on private.listing_rules_acceptances from public, anon, authenticated;

create function private.accepted_listing_rules() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from private.listing_rules_acceptances where user_id = auth.uid()) $$;
revoke execute on function private.accepted_listing_rules() from public, anon, authenticated;
grant execute on function private.accepted_listing_rules() to authenticated;

create function public.accept_listing_rules() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin() or not private.can_manage_verification_listing() then
    raise exception 'Landlord access required.' using errcode = '42501';
  end if;
  insert into private.listing_rules_acceptances (user_id) values (auth.uid()) on conflict do nothing;
end;
$$;
revoke execute on function public.accept_listing_rules() from public, anon, authenticated;
grant execute on function public.accept_listing_rules() to authenticated;

alter policy "Landlords upload into their own folder" on storage.objects with check (
  bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.can_manage_verification_listing()) and not (select public.is_admin())
  and (select private.accepted_listing_rules())
);

create or replace function private.check_submission(listing public.listings) returns void
language plpgsql set search_path = ''
as $$
begin
  if auth.uid() = listing.owner_id and not private.accepted_listing_rules() then
    raise exception 'Accept the listing rules before submitting.';
  end if;
  if cardinality(listing.photo_paths) = 0 or exists (
    select 1 from unnest(listing.photo_paths) as photo(path)
    where not starts_with(path, listing.owner_id::text || '/' || listing.id::text || '/')
      or not exists (select 1 from storage.objects o where o.bucket_id = 'listing-photos' and o.name = photo.path)
  ) then raise exception 'Attach photos belonging to this listing before submitting.'; end if;
  if not exists (
    select 1 from public.landlord_profiles p where p.user_id = listing.owner_id
      and (p.public_phone <> '' or p.public_email <> '' or p.facebook_url <> '' or p.instagram_url <> '' or p.messenger_url <> '')
  ) then raise exception 'Add a public contact method to your landlord profile before submitting.'; end if;
end;
$$;

create table private.signal_limits (
  name text not null,
  minute timestamptz not null,
  hits integer not null default 1,
  primary key (name, minute)
);
alter table private.signal_limits enable row level security;
revoke all on private.signal_limits from public, anon, authenticated;

create function private.take_signal(p_name text, p_limit integer) returns boolean
language plpgsql set search_path = ''
as $$
begin
  insert into private.signal_limits as counters (name, minute) values (p_name, date_trunc('minute', clock_timestamp()))
  on conflict (name, minute) do update set hits = counters.hits + 1 where counters.hits < p_limit;
  return found;
end;
$$;
revoke execute on function private.take_signal(text, integer) from public, anon, authenticated;

create or replace function public.record_app_open(p_id uuid, p_installation_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_id is not null and p_installation_id is not null and private.take_signal('app-open', 300) then
    insert into private.app_opens (id, installation_id) values (p_id, p_installation_id) on conflict (id) do nothing;
  end if;
end;
$$;

create or replace function public.record_listing_event(listing_id uuid, event_kind text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if event_kind in ('view', 'contact', 'map', 'facebook') and exists (
    select 1 from public.published_listings where id = listing_id
  ) then
    if private.take_signal('listing-event', 600) then
      insert into private.listing_events (listing_id, kind) values (listing_id, event_kind);
    end if;
  end if;
end;
$$;

create table private.listing_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings on delete cascade,
  reason text not null check (reason in ('scam', 'personal_information', 'photo_rights', 'unsafe', 'other')),
  detail text not null check (char_length(detail) <= 500),
  reported_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table private.listing_reports enable row level security;
revoke all on private.listing_reports from public, anon, authenticated;
create index listing_reports_listing on private.listing_reports (listing_id);
create index listing_reports_open on private.listing_reports (reported_at, id) where resolved_at is null;
create index listing_reports_resolved on private.listing_reports (resolved_at) where resolved_at is not null;

create function public.report_listing(p_listing uuid, p_reason text, p_detail text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_reason is null or p_reason not in ('scam', 'personal_information', 'photo_rights', 'unsafe', 'other')
    or char_length(coalesce(p_detail, '')) > 500 or (p_reason = 'other' and btrim(coalesce(p_detail, '')) = '') then
    raise exception 'Choose a reason and keep the details within 500 characters.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.published_listings where id = p_listing) then
    raise exception 'This listing is unavailable.' using errcode = '22023';
  end if;
  if not private.take_signal('listing-report', 30) then
    raise exception 'Too many reports right now. Please try again in a minute.' using errcode = 'P0001';
  end if;
  insert into private.listing_reports (listing_id, reason, detail) values (p_listing, p_reason, btrim(coalesce(p_detail, '')));
end;
$$;

create function public.admin_listing_reports()
returns table (id uuid, listing_id uuid, title text, reason text, detail text, reported_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return query select r.id, r.listing_id, l.title, r.reason, r.detail, r.reported_at
    from private.listing_reports r join public.listings l on l.id = r.listing_id
    where r.resolved_at is null order by r.reported_at, r.id limit 50;
end;
$$;

create function public.resolve_listing_report(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  update private.listing_reports set resolved_at = now() where id = p_id and resolved_at is null;
end;
$$;

revoke execute on function public.report_listing(uuid, text, text), public.admin_listing_reports(),
  public.resolve_listing_report(uuid) from public, anon, authenticated;
grant execute on function public.report_listing(uuid, text, text) to anon, authenticated;
grant execute on function public.admin_listing_reports(), public.resolve_listing_report(uuid) to authenticated;

drop function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision, text, jsonb);

create function public.browse_listing_page(
  p_offset integer default 0,
  p_search text default '',
  p_min_rent bigint default null,
  p_max_rent bigint default null,
  p_order text default 'latest',
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_collection text default 'all',
  p_bounds jsonb default null,
  p_blocked_owners uuid[] default '{}'
) returns jsonb
language sql stable set search_path = ''
as $$
  with terms as materialized (
    select term from regexp_split_to_table(lower(btrim(left(coalesce(p_search, ''), 200))), '\s+') as term
    where term <> ''
  ), bounds as (
    select (p_bounds->>'south')::double precision as south, (p_bounds->>'north')::double precision as north,
      (p_bounds->>'west')::double precision as west, (p_bounds->>'east')::double precision as east
  ), candidates as materialized (
    select l as listing
    from public.published_listings l cross join bounds b
    where (p_min_rent is null or l.monthly_rent >= p_min_rent)
      and (p_max_rent is null or l.monthly_rent <= p_max_rent)
      and not (l.owner_id = any(coalesce(array_remove(p_blocked_owners[1:200], null), '{}'::uuid[])))
      and not exists (select 1 from terms where strpos(lower(l.title || ' ' || l.address), term) = 0)
      and (p_bounds is null or (
        l.latitude between b.south and b.north and case when b.west <= b.east
          then l.longitude between b.west and b.east
          else l.longitude >= b.west or l.longitude <= b.east
        end
      ))
      and case p_collection
        when 'featured' then l.featured_until > now()
        when 'recent' then l.published_at between now() - interval '168 hours' and now()
        else true
      end
    order by case when p_collection = 'featured' then l.featured_at end desc nulls last,
      case when p_latitude between -90 and 90 and p_longitude between -180 and 180 then
        power(sin(radians(l.latitude - p_latitude) / 2), 2) +
        cos(radians(l.latitude)) * cos(radians(p_latitude)) *
        power(sin(radians(l.longitude - p_longitude) / 2), 2)
      end asc nulls last,
      case when p_order = 'price_asc' then l.monthly_rent end asc nulls last,
      case when p_order = 'price_desc' then l.monthly_rent end desc nulls last,
      l.published_at desc nulls last, l.id
    offset greatest(p_offset, 0) limit 11
  ), page as (
    select listing, row_number() over () as position from candidates limit 10
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(listing) order by position) from page), '[]'::jsonb),
    'has_more', (select count(*) > 10 from candidates)
  )
$$;

revoke execute on function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision, text, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision, text, jsonb, uuid[]) to anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('dormdito-privacy-retention', '15 18 * * *', $job$
  delete from private.app_opens where occurred_at < now() - interval '90 days';
  delete from private.listing_events where occurred_at < now() - interval '90 days';
  delete from private.listing_reports where resolved_at < now() - interval '90 days';
  delete from private.signal_limits where minute < now() - interval '1 day';
$job$);

commit;
