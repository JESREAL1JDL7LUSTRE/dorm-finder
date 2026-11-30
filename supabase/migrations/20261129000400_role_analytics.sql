create index listing_events_listing_date on private.listing_events (listing_id, occurred_at desc);

create or replace function public.record_listing_event(listing_id uuid, event_kind text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if event_kind in ('view', 'contact', 'map', 'facebook') and exists (
    select 1 from public.listings l where l.id = listing_id
      and l.status = 'approved' and l.hidden_at is null and private.landlord_active(l.owner_id)
  ) then
    insert into private.listing_events (listing_id, kind) values (listing_id, event_kind);
  end if;
end;
$$;

create function private.activity_overview(account_id uuid) returns jsonb
language sql stable set search_path = ''
as $$
  with events as materialized (
    select e.kind, e.occurred_at, e.listing_id, l.title, split_part(l.address, ',', 1) as area
    from private.listing_events e join public.listings l on l.id = e.listing_id
    where e.occurred_at >= now() - interval '30 days' and (account_id is null or l.owner_id = account_id)
  )
  select jsonb_build_object(
    'events', (select coalesce(jsonb_object_agg(kind, count), '{}'::jsonb)
      from (select kind, count(*) from events group by kind) counts),
    'weekly', (select jsonb_agg(to_jsonb(days) order by days.day)
      from (select to_char(d.day, 'Dy') as label, d.day::date as day,
        (select count(*) from events e where e.kind = 'view' and e.occurred_at >= d.day
          and e.occurred_at < d.day + interval '1 day') as views
        from generate_series(date_trunc('day',now()) - interval '6 days', date_trunc('day',now()), interval '1 day') d(day)) days),
    'top_areas', (select coalesce(jsonb_agg(to_jsonb(areas) order by views desc, area), '[]'::jsonb)
      from (select area, count(*) as views from events where kind = 'view'
        group by area order by views desc, area limit 5) areas),
    'top_listings', (select coalesce(jsonb_agg(to_jsonb(ranked) order by views desc, title, id), '[]'::jsonb)
      from (select listing_id as id, title, count(*) as views from events where kind = 'view'
        group by listing_id, title order by views desc, title, listing_id limit 5) ranked)
  )
$$;

create function public.landlord_insights() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin() or not public.account_is_active() then
    raise exception 'Landlord access required.' using errcode = '42501';
  end if;
  return private.activity_overview(auth.uid());
end;
$$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return private.activity_overview(null) || jsonb_build_object(
    'users', (select jsonb_build_object('total', count(*), 'landlords', count(*) filter (where a.user_id is null),
      'active', count(*) filter (where s.user_id is null))
      from auth.users u left join private.admins a on a.user_id = u.id
      left join private.suspended_landlords s on s.user_id = u.id where not u.is_anonymous),
    'statuses', (select coalesce(jsonb_object_agg(status, count), '{}'::jsonb)
      from (select case when hidden_at is not null then 'hidden' else status::text end as status, count(*)
        from public.listings group by 1) data),
    'awaiting', (select count(*) from public.listings l where l.status = 'pending'
      or exists (select 1 from private.listing_revisions r where r.id = l.id)),
    'recent', (select coalesce(jsonb_agg(to_jsonb(data) order by occurred_at desc, id desc), '[]'::jsonb)
      from (select m.id, m.listing_id, l.title, m.decision, m.occurred_at
        from private.moderation_log m join public.listings l on l.id = m.listing_id
        order by m.occurred_at desc, m.id desc limit 10) data)
  );
end;
$$;

revoke execute on function private.activity_overview(uuid), public.landlord_insights() from public, anon, authenticated;
grant execute on function public.landlord_insights() to authenticated;

