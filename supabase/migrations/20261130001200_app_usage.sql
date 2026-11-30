create table private.app_opens (
  id uuid primary key,
  installation_id uuid not null,
  occurred_at timestamptz not null default now()
);

alter table private.app_opens enable row level security;
revoke all on private.app_opens from public, anon, authenticated;

create index app_opens_by_time on private.app_opens (occurred_at) include (installation_id);

create function public.record_app_open(p_id uuid, p_installation_id uuid) returns void
language sql security definer set search_path = ''
as $$
  insert into private.app_opens (id, installation_id) values (p_id, p_installation_id)
  on conflict (id) do nothing
$$;

create function public.admin_usage(p_range text default '30d') returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  period_end timestamptz := now();
  period_start timestamptz;
  bucket_unit text := case when p_range = '24h' then 'hour' else 'day' end;
  bucket_width interval := case when p_range = '24h' then interval '1 hour' else interval '1 day' end;
  report_zone constant text := 'Asia/Manila';
  report jsonb;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  period_start := period_end - case p_range
    when '24h' then interval '24 hours'
    when '7d' then interval '168 hours'
    when '30d' then interval '720 hours'
    when '90d' then interval '2160 hours'
  end;
  if period_start is null then raise exception 'Choose a supported analytics range.' using errcode = '22023'; end if;

  with opens as materialized (
    select installation_id, date_trunc(bucket_unit, occurred_at at time zone report_zone) as bucket
    from private.app_opens
    where occurred_at between period_start and period_end
  ), opens_by_bucket as (
    select bucket, count(*) as app_opens, count(distinct installation_id) as active_devices
    from opens group by bucket
  ), views_by_bucket as (
    select date_trunc(bucket_unit, occurred_at at time zone report_zone) as bucket, count(*) as listing_views
    from private.listing_events
    where kind = 'view' and occurred_at between period_start and period_end
    group by bucket
  ), buckets as (
    select generate_series(date_trunc(bucket_unit, period_start at time zone report_zone),
      date_trunc(bucket_unit, period_end at time zone report_zone), bucket_width) as bucket
  )
  select jsonb_build_object(
    'start', period_start, 'end', period_end,
    'totals', jsonb_build_object(
      'app_opens', (select count(*) from opens),
      'active_devices', (select count(distinct installation_id) from opens),
      'listing_views', (select coalesce(sum(listing_views), 0) from views_by_bucket)
    ),
    'points', (select jsonb_agg(jsonb_build_object(
      'at', b.bucket at time zone report_zone,
      'app_opens', coalesce(o.app_opens, 0),
      'active_devices', coalesce(o.active_devices, 0),
      'listing_views', coalesce(v.listing_views, 0)
    ) order by b.bucket) from buckets b
      left join opens_by_bucket o using (bucket)
      left join views_by_bucket v using (bucket))
  ) into report;
  return report;
end;
$$;

revoke execute on function public.record_app_open(uuid, uuid), public.admin_usage(text) from public, anon, authenticated;
grant execute on function public.record_app_open(uuid, uuid) to anon, authenticated;
grant execute on function public.admin_usage(text) to authenticated;
