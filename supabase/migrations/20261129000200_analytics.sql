create table private.listing_events (
  id bigint generated always as identity primary key,
  listing_id uuid not null references public.listings on delete cascade,
  kind text not null check (kind in ('view', 'contact', 'map', 'facebook')),
  occurred_at timestamptz not null default now()
);

create index events_occurred_at on private.listing_events (occurred_at);

create function public.record_listing_event(listing_id uuid, event_kind text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if event_kind in ('view', 'contact', 'map', 'facebook') and exists (
    select 1 from public.listings l where l.id = listing_id and l.status = 'approved'
  ) then
    insert into private.listing_events (listing_id, kind) values (listing_id, event_kind);
  end if;
end;
$$;

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (select public.is_admin()) then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'statuses', (select coalesce(jsonb_object_agg(status, count), '{}'::jsonb)
      from (select status, count(*) from public.listings group by status) data),
    'events', (select coalesce(jsonb_object_agg(kind, count), '{}'::jsonb)
      from (select kind, count(*) from private.listing_events
        where occurred_at >= now() - interval '30 days' group by kind) data),
    'recent', (select coalesce(jsonb_agg(to_jsonb(data) order by occurred_at desc, id desc), '[]'::jsonb)
      from (select m.id, m.listing_id, l.title, m.decision, m.occurred_at
        from private.moderation_log m join public.listings l on l.id = m.listing_id
        order by m.occurred_at desc, m.id desc limit 10) data)
  );
end;
$$;

revoke execute on function public.record_listing_event(uuid, text), public.admin_overview() from public, anon, authenticated;
grant execute on function public.record_listing_event(uuid, text) to anon, authenticated;
grant execute on function public.admin_overview() to authenticated;

