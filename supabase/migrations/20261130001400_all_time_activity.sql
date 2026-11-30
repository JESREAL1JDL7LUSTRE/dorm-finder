create or replace function public.admin_usage(p_range text default '30d') returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  period_end timestamptz := now();
  period_start timestamptz;
  bucket_unit text;
  bucket_width interval;
  report_zone constant text := 'Asia/Manila';
  report jsonb;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if p_range = 'all' then
    period_start := coalesce(least(
      (select min(occurred_at) from private.app_opens where occurred_at <= period_end),
      (select min(occurred_at) from private.listing_events where kind = 'view' and occurred_at <= period_end)
    ), period_end);
  else
    period_start := period_end - case p_range
      when '24h' then interval '24 hours'
      when '7d' then interval '168 hours'
      when '30d' then interval '720 hours'
      when '90d' then interval '2160 hours'
    end;
  end if;
  if period_start is null then raise exception 'Choose a supported analytics range.' using errcode = '22023'; end if;

  bucket_unit := case
    when p_range = '24h' then 'hour'
    when p_range = 'all' and period_start < period_end - interval '7 years' then 'year'
    when p_range = 'all' and period_start < period_end - interval '90 days' then 'month'
    else 'day'
  end;
  bucket_width := ('1 ' || bucket_unit)::interval;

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
    'start', period_start, 'end', period_end, 'bucket', bucket_unit,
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
