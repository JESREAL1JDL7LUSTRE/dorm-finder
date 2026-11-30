alter table public.listings add column featured_until timestamptz;
-- Revision snapshots mirror the listing record shape.
alter table private.listing_revisions add column featured_until timestamptz;

update public.listings set featured_until = featured_at + interval '168 hours'
where featured_at is not null;

alter table public.listings add constraint listing_feature_period check (
  (featured_at is null and featured_until is null)
  or (featured_at is not null and featured_until is not null and featured_until > featured_at)
);

create or replace view public.published_listings with (security_invoker = true) as
select l.* from public.listings l
where l.status = 'approved' and l.hidden_at is null and private.landlord_active(l.owner_id);

drop function public.set_listing_featured(uuid, boolean);
create function public.set_listing_featured(p_id uuid, p_featured boolean, p_duration_days integer default 7) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if p_featured is null then raise exception 'Choose a featured setting.'; end if;
  if p_featured and (p_duration_days is null or p_duration_days not between 1 and 365) then
    raise exception 'Enter a duration from 1 to 365 days.' using errcode = '22023';
  end if;

  update public.listings l set
    featured_at = case when p_featured then
      case when l.featured_until > now() then l.featured_at else now() end
    end,
    featured_until = case when p_featured then now() + make_interval(hours => p_duration_days * 24) end
  where l.id = p_id and (not p_featured or (
    l.status = 'approved' and l.hidden_at is null and private.landlord_active(l.owner_id)
  ));
  if not found then raise exception 'Choose a visible, published listing to feature.'; end if;
end;
$$;

revoke execute on function public.set_listing_featured(uuid, boolean, integer) from public, anon, authenticated;
grant execute on function public.set_listing_featured(uuid, boolean, integer) to authenticated;

create or replace function public.browse_listing_page(
  p_offset integer default 0,
  p_search text default '',
  p_min_rent bigint default null,
  p_max_rent bigint default null,
  p_order text default 'latest',
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_collection text default 'all',
  p_bounds jsonb default null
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
