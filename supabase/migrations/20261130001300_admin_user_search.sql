create view private.managed_accounts as
select u.id, coalesce(u.email, '') as email, name.display_name,
  case when a.user_id is not null then 'admin' else 'landlord' end as role,
  private.landlord_active(u.id) as active,
  (select count(*) from public.listings l where l.owner_id = u.id) as listings,
  lower(concat_ws(' ', name.display_name, u.email, u.raw_user_meta_data->>'username', u.raw_user_meta_data->>'full_name')) as search_text
from auth.users u
left join private.admins a on a.user_id = u.id
left join public.landlord_profiles p on p.user_id = u.id
cross join lateral (
  select coalesce(nullif(p.display_name, ''), nullif(u.raw_user_meta_data->>'full_name', ''),
    nullif(split_part(u.email, '@', 1), ''), 'Account') as display_name
) name
where not u.is_anonymous;

create function private.managed_search_terms(p_search text) returns text[]
language sql immutable set search_path = ''
as $$ select regexp_split_to_array(lower(btrim(left(coalesce(p_search, ''), 200))), '\s+') $$;

create or replace function public.admin_users() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(account) - 'search_text'
      order by account.role desc, account.display_name desc, account.id), '[]'::jsonb)
    from private.managed_accounts account
  );
end;
$$;

create function public.admin_users_page(p_offset integer default 0, p_search text default '',
  p_taken boolean default null, p_account_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  terms text[] := private.managed_search_terms(p_search);
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return (
    with candidates as materialized (
      select account.* from private.managed_accounts account
      where (p_account_id is null or account.id = p_account_id)
        and (
          (p_taken is null and not exists (
            select from unnest(terms) term where strpos(account.search_text, term) = 0
          ))
          or (account.role = 'landlord' and exists (
            select from public.listings l
            where l.owner_id = account.id and (p_taken is null or l.is_taken = p_taken)
              and not exists (
                select from unnest(terms) term
                where strpos(account.search_text || ' ' || lower(l.title || ' ' || l.address), term) = 0
              )
          ))
        )
      order by account.role desc, account.display_name desc, account.id
      offset greatest(p_offset, 0) limit 11
    ), page as (
      select * from candidates order by role desc, display_name desc, id limit 10
    )
    select jsonb_build_object(
      'items', coalesce((select jsonb_agg(to_jsonb(page) - 'search_text'
        order by role desc, display_name desc, id) from page), '[]'::jsonb),
      'has_more', (select count(*) > 10 from candidates)
    )
  );
end;
$$;

create function public.admin_landlord_listings(p_owner_id uuid, p_offset integer default 0,
  p_search text default '', p_taken boolean default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  terms text[] := private.managed_search_terms(p_search);
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return (
    with candidates as materialized (
      select to_jsonb(l) || jsonb_build_object('pendingEdit', r.id is not null) as listing, l.updated_at, l.id
      from public.listings l join private.managed_accounts account on account.id = l.owner_id
      left join private.listing_revisions r on r.id = l.id
      where account.id = p_owner_id and account.role = 'landlord'
        and (p_taken is null or l.is_taken = p_taken)
        and not exists (
          select from unnest(terms) term
          where strpos(account.search_text || ' ' || lower(l.title || ' ' || l.address), term) = 0
        )
      order by l.updated_at desc, l.id
      offset greatest(p_offset, 0) limit 11
    ), page as (
      select * from candidates order by updated_at desc, id limit 10
    )
    select jsonb_build_object(
      'items', coalesce((select jsonb_agg(listing order by updated_at desc, id) from page), '[]'::jsonb),
      'has_more', (select count(*) > 10 from candidates)
    )
  );
end;
$$;

revoke all on private.managed_accounts from public, anon, authenticated;
revoke execute on function private.managed_search_terms(text), public.admin_users_page(integer, text, boolean, uuid),
  public.admin_landlord_listings(uuid, integer, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_users_page(integer, text, boolean, uuid),
  public.admin_landlord_listings(uuid, integer, text, boolean) to authenticated;
