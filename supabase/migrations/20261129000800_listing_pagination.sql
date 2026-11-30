create function public.browse_listing_page(
  p_offset integer default 0,
  p_search text default '',
  p_min_rent bigint default null,
  p_max_rent bigint default null,
  p_order text default 'latest',
  p_latitude double precision default null,
  p_longitude double precision default null
) returns jsonb
language sql stable set search_path = ''
as $$
  with terms as materialized (
    select term from regexp_split_to_table(lower(btrim(left(coalesce(p_search, ''), 200))), '\s+') as term
    where term <> ''
  ), candidates as materialized (
    select l as listing
    from public.published_listings l
    where (p_min_rent is null or l.monthly_rent >= p_min_rent)
      and (p_max_rent is null or l.monthly_rent <= p_max_rent)
      and not exists (select 1 from terms where strpos(lower(l.title || ' ' || l.address), term) = 0)
    order by case when p_latitude between -90 and 90 and p_longitude between -180 and 180 then
        power(sin(radians(l.latitude - p_latitude) / 2), 2) +
        cos(radians(l.latitude)) * cos(radians(p_latitude)) *
        power(sin(radians(l.longitude - p_longitude) / 2), 2)
      end asc nulls last,
      case when p_order = 'price_asc' then l.monthly_rent end asc nulls last,
      case when p_order = 'price_desc' then l.monthly_rent end desc nulls last,
      l.updated_at desc, l.id
    offset greatest(p_offset, 0) limit 11
  ), page as (
    select listing, row_number() over () as position from candidates limit 10
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(listing) order by position) from page), '[]'::jsonb),
    'has_more', (select count(*) > 10 from candidates)
  )
$$;

create function public.review_listing_page(p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return (
    with candidates as materialized (
      select to_jsonb(l) || jsonb_build_object('pendingEdit', r.id is not null) as listing
      from public.listings l left join private.listing_revisions r on r.id = l.id
      where l.status = 'pending' or r.id is not null
      order by coalesce(r.updated_at, l.updated_at) desc, l.id
      offset greatest(p_offset, 0) limit 11
    ), page as (
      select listing, row_number() over () as position from candidates limit 10
    )
    select jsonb_build_object(
      'items', coalesce((select jsonb_agg(listing order by position) from page), '[]'::jsonb),
      'has_more', (select count(*) > 10 from candidates)
    )
  );
end;
$$;

create function public.pending_edits_for_page(p_ids uuid[]) returns uuid[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(id), '{}'::uuid[]) from private.listing_revisions
  where id = any(p_ids[1:10])
    and (public.is_admin() or (owner_id = auth.uid() and public.account_is_active()))
$$;

revoke execute on function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision),
  public.review_listing_page(integer), public.pending_edits_for_page(uuid[]) from public, anon, authenticated;
grant execute on function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision)
  to anon, authenticated;
grant execute on function public.review_listing_page(integer), public.pending_edits_for_page(uuid[])
  to authenticated;
