begin;

create function private.can_manage_verification_listing() returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.account_access_status() in ('active', 'pending')
$$;

revoke execute on function private.can_manage_verification_listing() from public, anon, authenticated;
grant execute on function private.can_manage_verification_listing() to anon, authenticated;

create function private.limit_pending_landlord_listings() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.owner_id = auth.uid() and public.account_access_status() = 'pending' then
    -- Serialize first drafts for the same account across concurrent requests.
    perform 1 from auth.users where id = new.owner_id for update;
    if public.account_access_status() = 'pending' and exists (
      select 1 from public.listings where owner_id = new.owner_id
    ) then
      raise exception 'You can add one listing before account approval.';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.limit_pending_landlord_listings() from public, anon, authenticated;
create trigger limit_pending_landlord_listings before insert on public.listings
for each row execute function private.limit_pending_landlord_listings();

alter policy "Active landlords manage their contacts" on public.landlord_profiles
using (user_id = (select auth.uid()) and (select private.can_manage_verification_listing()) and not (select public.is_admin()))
with check (user_id = (select auth.uid()) and (select private.can_manage_verification_listing()) and not (select public.is_admin()));

alter policy "Read public, own, or moderated listings" on public.listings using (
  (status = 'approved' and hidden_at is null and private.landlord_active(owner_id))
  or (owner_id = (select auth.uid()) and (select private.can_manage_verification_listing())) or (select public.is_admin())
);

alter policy "Landlords create their own drafts" on public.listings with check (
  owner_id = (select auth.uid()) and status = 'draft' and (select private.can_manage_verification_listing()) and not (select public.is_admin())
);

alter policy "Landlords edit unpublished drafts outside review" on public.listings
using (owner_id = (select auth.uid()) and status in ('draft', 'rejected') and (select private.can_manage_verification_listing()) and not (select public.is_admin()))
with check (owner_id = (select auth.uid()) and status = 'draft' and (select private.can_manage_verification_listing()) and not (select public.is_admin()));

alter policy "Landlords upload into their own folder" on storage.objects with check (
  bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.can_manage_verification_listing()) and not (select public.is_admin())
);

alter policy "Read authorized listing photos" on storage.objects using (
  bucket_id = 'listing-photos' and (
    ((storage.foldername(name))[1] = (select auth.uid())::text and (select private.can_manage_verification_listing()))
    or (select public.is_admin())
    or exists (select 1 from public.listings l where l.status = 'approved' and l.hidden_at is null
      and private.landlord_active(l.owner_id) and name = any(l.photo_paths))
  )
);

alter policy "Landlords clean up unreferenced uploads" on storage.objects using (
  bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.can_manage_verification_listing()) and not private.revision_uses_photo(name)
  and not exists (select 1 from public.listings l where name = any(l.photo_paths))
);

create or replace function public.submit_listing(listing_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare listing public.listings%rowtype;
begin
  select * into listing from public.listings where id = listing_id and owner_id = auth.uid() for update;
  if not found or public.is_admin() or not private.can_manage_verification_listing() then raise exception 'Listing unavailable.'; end if;
  if listing.status = 'pending' then return; end if;
  if listing.status <> 'draft' then raise exception 'Save your changes before submitting.'; end if;
  perform private.check_submission(listing);
  update public.listings set status = 'pending', review_note = '' where id = listing_id;
end;
$$;

create or replace function public.approve_landlord(account_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if not exists (select 1 from auth.users where id = account_id and not is_anonymous)
    or exists (select 1 from private.admins where user_id = account_id) then
    raise exception 'Landlord account unavailable.';
  end if;
  if exists (select 1 from private.landlord_approvals where user_id = account_id) then return; end if;
  perform 1 from public.listings l where l.owner_id = account_id and l.status = 'approved' and l.hidden_at is null for update;
  if not found then raise exception 'Approve a verification listing before approving this account.'; end if;
  insert into private.landlord_approvals (user_id) values (account_id) on conflict do nothing;
end;
$$;

create or replace view private.managed_accounts as
select u.id, coalesce(u.email, '') as email, name.display_name,
  case when a.user_id is not null then 'admin' else 'landlord' end as role,
  private.landlord_active(u.id) as active,
  (select count(*) from public.listings l where l.owner_id = u.id) as listings,
  lower(concat_ws(' ', name.display_name, u.email, u.raw_user_meta_data->>'username', u.raw_user_meta_data->>'full_name')) as search_text,
  (a.user_id is null and approval.user_id is null) as pending_approval,
  exists (select 1 from public.listings l where l.owner_id = u.id and l.status = 'approved' and l.hidden_at is null) as has_verified_listing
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
