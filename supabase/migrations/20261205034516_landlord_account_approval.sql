begin;

create table private.landlord_approvals (
  user_id uuid primary key references auth.users on delete cascade
);
alter table private.landlord_approvals enable row level security;
revoke all on private.landlord_approvals from public, anon, authenticated;

-- Preserve access for accounts created before verification was introduced.
insert into private.landlord_approvals (user_id)
select u.id from auth.users u
where not u.is_anonymous and not exists (select 1 from private.admins a where a.user_id = u.id);

create or replace function private.landlord_active(account_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select (
    exists (select 1 from private.landlord_approvals where user_id = account_id)
    or exists (select 1 from private.admins where user_id = account_id)
  ) and not exists (select 1 from private.suspended_landlords where user_id = account_id)
$$;

create function public.account_access_status() returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when public.account_is_active() then 'active'
    when exists (select 1 from auth.users u where u.id = auth.uid() and not u.is_anonymous)
      and not exists (select 1 from private.admins where user_id = auth.uid())
      and not exists (select 1 from private.landlord_approvals where user_id = auth.uid())
      then 'pending'
    else 'deactivated'
  end
$$;

create function public.approve_landlord(account_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if not exists (select 1 from auth.users where id = account_id and not is_anonymous)
    or exists (select 1 from private.admins where user_id = account_id) then
    raise exception 'Landlord account unavailable.';
  end if;
  insert into private.landlord_approvals (user_id) values (account_id) on conflict do nothing;
end;
$$;

revoke execute on function public.account_access_status(), public.approve_landlord(uuid) from public, anon, authenticated;
grant execute on function public.account_access_status(), public.approve_landlord(uuid) to authenticated;

create or replace view private.managed_accounts as
select u.id, coalesce(u.email, '') as email, name.display_name,
  case when a.user_id is not null then 'admin' else 'landlord' end as role,
  private.landlord_active(u.id) as active,
  (select count(*) from public.listings l where l.owner_id = u.id) as listings,
  lower(concat_ws(' ', name.display_name, u.email, u.raw_user_meta_data->>'username', u.raw_user_meta_data->>'full_name')) as search_text,
  (a.user_id is null and approval.user_id is null) as pending_approval
from auth.users u
left join private.admins a on a.user_id = u.id
left join private.landlord_approvals approval on approval.user_id = u.id
left join public.landlord_profiles p on p.user_id = u.id
cross join lateral (
  select coalesce(nullif(p.display_name, ''), nullif(u.raw_user_meta_data->>'full_name', ''),
    nullif(split_part(u.email, '@', 1), ''), 'Account') as display_name
) name
where not u.is_anonymous;
commit;
