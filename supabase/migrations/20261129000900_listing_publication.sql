alter table public.listings add column published_at timestamptz, add column featured_at timestamptz;
-- The revision workflow copies the listing record into this table.
alter table private.listing_revisions add column published_at timestamptz, add column featured_at timestamptz;

-- Curation and publication metadata do not change the listing's edit version.
drop trigger touch_listing on public.listings;
create trigger touch_listing before update of
  title, description, address, latitude, longitude, monthly_rent, contact_name, phone, email,
  facebook_url, photo_paths, status, review_note, hidden_at
on public.listings for each row execute function private.touch_listing();

update public.listings l set published_at = coalesce((
  select min(m.occurred_at) from private.moderation_log m
  where m.listing_id = l.id and m.decision = 'approved' and not m.is_edit
), l.created_at)
where l.status = 'approved';

create function private.set_listing_publication() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status = 'approved' and new.published_at is null then
    if tg_op = 'INSERT' then new.published_at := new.created_at;
    else new.published_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger set_listing_publication before insert or update of status on public.listings
for each row execute function private.set_listing_publication();

create index listings_publication on public.listings (published_at desc, id)
where status = 'approved' and hidden_at is null;
create index listings_featured on public.listings (featured_at desc, id)
where featured_at is not null and status = 'approved' and hidden_at is null;

create or replace view public.published_listings with (security_invoker = true) as
select l.* from public.listings l
where l.status = 'approved' and l.hidden_at is null and private.landlord_active(l.owner_id);

create function public.set_listing_featured(p_id uuid, p_featured boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if p_featured is null then raise exception 'Choose a featured setting.'; end if;
  update public.listings l
    set featured_at = case when p_featured then coalesce(l.featured_at, now()) else null end
    where l.id = p_id and (not p_featured or (
      l.status = 'approved' and l.hidden_at is null and private.landlord_active(l.owner_id)
    ));
  if not found then raise exception 'Choose a visible, published listing to feature.'; end if;
end;
$$;

drop function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision);

create function public.browse_listing_page(
  p_offset integer default 0,
  p_search text default '',
  p_min_rent bigint default null,
  p_max_rent bigint default null,
  p_order text default 'latest',
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_collection text default 'all'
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
      and case p_collection
        when 'featured' then l.featured_at is not null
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

revoke execute on function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision, text),
  public.set_listing_featured(uuid, boolean) from public, anon, authenticated;
grant execute on function public.browse_listing_page(integer, text, bigint, bigint, text, double precision, double precision, text)
  to anon, authenticated;
grant execute on function public.set_listing_featured(uuid, boolean) to authenticated;
