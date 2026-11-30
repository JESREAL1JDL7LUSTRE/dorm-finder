create table private.suspended_landlords (
  user_id uuid primary key references auth.users on delete cascade,
  suspended_at timestamptz not null default now()
);

create function private.landlord_active(account_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select not exists (select 1 from private.suspended_landlords where user_id = account_id) $$;

create function public.account_is_active() returns boolean
language sql stable security definer set search_path = ''
as $$ select private.landlord_active(auth.uid()) $$;

alter table public.listings add column hidden_at timestamptz;
create table private.listing_revisions (like public.listings including constraints);
alter table private.listing_revisions add primary key (id);
alter table private.listing_revisions add foreign key (id) references public.listings(id) on delete cascade;
alter table private.moderation_log add column is_edit boolean not null default false;
create index moderation_log_listing on private.moderation_log (listing_id, id desc);

create table public.landlord_profiles (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  display_name text not null default '' check (char_length(display_name) <= 100),
  public_email text not null default '' check (public_email = '' or (char_length(public_email) <= 254 and public_email ~ '^[^[:space:]?&@]+@[^[:space:]?&@]+\.[^[:space:]?&@]+$')),
  public_phone text not null default '' check (public_phone = '' or public_phone ~ '^\+?[0-9 ()-]{7,28}$'),
  facebook_url text not null default '' check (char_length(facebook_url) <= 500 and (facebook_url = '' or facebook_url ~ '^https://(www\.|m\.)?facebook\.com/[[:alnum:]_.]+([/?#][^[:space:]]*)?$')),
  instagram_url text not null default '' check (char_length(instagram_url) <= 500 and (instagram_url = '' or instagram_url ~ '^https://(www\.)?instagram\.com/[[:alnum:]_.]+([/?#][^[:space:]]*)?$')),
  messenger_url text not null default '' check (char_length(messenger_url) <= 500 and (messenger_url = '' or messenger_url ~ '^https://m\.me/[[:alnum:]_.]+([/?#][^[:space:]]*)?$'))
);
alter table public.landlord_profiles enable row level security;
revoke all on public.landlord_profiles from public, anon, authenticated;
grant select on public.landlord_profiles to anon, authenticated;
grant insert, update on public.landlord_profiles to authenticated;
create policy "Read public landlord contacts" on public.landlord_profiles for select to anon, authenticated using (
  user_id = (select auth.uid()) or (select public.is_admin()) or exists (
    select 1 from public.listings l where l.owner_id = user_id and l.status = 'approved'
      and l.hidden_at is null and private.landlord_active(l.owner_id)
  )
);
create policy "Active landlords manage their contacts" on public.landlord_profiles for all to authenticated
using (user_id = (select auth.uid()) and (select public.account_is_active()) and not (select public.is_admin()))
with check (user_id = (select auth.uid()) and (select public.account_is_active()) and not (select public.is_admin()));

drop policy "Read public, own, or moderated listings" on public.listings;
create policy "Read public, own, or moderated listings" on public.listings for select to anon, authenticated using (
  (status = 'approved' and hidden_at is null and private.landlord_active(owner_id))
  or (owner_id = (select auth.uid()) and (select public.account_is_active())) or (select public.is_admin())
);
drop policy "Landlords create their own drafts" on public.listings;
create policy "Landlords create their own drafts" on public.listings for insert to authenticated with check (
  owner_id = (select auth.uid()) and status = 'draft' and (select public.account_is_active()) and not (select public.is_admin())
);
drop policy "Landlords edit their own listings outside review" on public.listings;
create policy "Landlords edit unpublished drafts outside review" on public.listings for update to authenticated
using (owner_id = (select auth.uid()) and status in ('draft', 'rejected') and (select public.account_is_active()) and not (select public.is_admin()))
with check (owner_id = (select auth.uid()) and status = 'draft' and (select public.account_is_active()) and not (select public.is_admin()));

create or replace function private.prepare_listing() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.photo_paths) as photo(path)
    where not starts_with(path, new.owner_id::text || '/' || new.id::text || '/')
  ) then raise exception 'Choose photos attached to this listing.'; end if;
  if tg_op = 'UPDATE' and current_user = 'authenticated' then
    new.status := 'draft';
    new.review_note := '';
  end if;
  return new;
end;
$$;

create function private.revision_uses_photo(photo_name text) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from private.listing_revisions r where r.owner_id = auth.uid() and photo_name = any(r.photo_paths)) $$;

drop policy "Landlords upload into their own folder" on storage.objects;
create policy "Landlords upload into their own folder" on storage.objects for insert to authenticated with check (
  bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.account_is_active()) and not (select public.is_admin())
);
drop policy "Read authorized listing photos" on storage.objects;
create policy "Read authorized listing photos" on storage.objects for select to anon, authenticated using (
  bucket_id = 'listing-photos' and (
    ((storage.foldername(name))[1] = (select auth.uid())::text and (select public.account_is_active()))
    or (select public.is_admin())
    or exists (select 1 from public.listings l where l.status = 'approved' and l.hidden_at is null
      and private.landlord_active(l.owner_id) and name = any(l.photo_paths))
  )
);
drop policy "Landlords clean up unreferenced uploads" on storage.objects;
create policy "Landlords clean up unreferenced uploads" on storage.objects for delete to authenticated using (
  bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.account_is_active()) and not private.revision_uses_photo(name)
  and not exists (select 1 from public.listings l where name = any(l.photo_paths))
);

create function private.check_submission(listing public.listings) returns void
language plpgsql set search_path = ''
as $$
begin
  if cardinality(listing.photo_paths) = 0 or exists (
    select 1 from unnest(listing.photo_paths) as photo(path)
    where not starts_with(path, listing.owner_id::text || '/' || listing.id::text || '/')
      or not exists (select 1 from storage.objects o where o.bucket_id = 'listing-photos' and o.name = photo.path)
  ) then raise exception 'Attach photos belonging to this listing before submitting.'; end if;
  if listing.phone = '' and listing.email = '' and listing.facebook_url = '' and not exists (
    select 1 from public.landlord_profiles p where p.user_id = listing.owner_id
      and (p.public_phone <> '' or p.public_email <> '' or p.facebook_url <> '' or p.instagram_url <> '' or p.messenger_url <> '')
  ) then raise exception 'Add a public contact method before submitting.'; end if;
end;
$$;

create or replace function public.submit_listing(listing_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare listing public.listings%rowtype;
begin
  select * into listing from public.listings where id = listing_id and owner_id = auth.uid() for update;
  if not found or public.is_admin() or not public.account_is_active() then raise exception 'Listing unavailable.'; end if;
  if listing.status = 'pending' then return; end if;
  if listing.status <> 'draft' then raise exception 'Save your changes before submitting.'; end if;
  perform private.check_submission(listing);
  update public.listings set status = 'pending', review_note = '' where id = listing_id;
end;
$$;

create function public.submit_listing_revision(listing_id uuid, changes jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare listing public.listings%rowtype;
begin
  select * into listing from public.listings where id = listing_id and owner_id = auth.uid() for update;
  if not found or public.is_admin() or not public.account_is_active() or listing.status <> 'approved' then
    raise exception 'Published listing unavailable.' using errcode = '42501';
  end if;
  if exists(select 1 from private.listing_revisions where id = listing_id) then
    raise exception 'This listing already has edits awaiting review.';
  end if;
  listing := jsonb_populate_record(listing, changes - array['id','owner_id','status','hidden_at','created_at','updated_at','review_note']);
  perform private.check_submission(listing);
  listing.updated_at := now();
  insert into private.listing_revisions select listing.*;
end;
$$;

create function public.listing_edit_state(listing_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() and not exists (
    select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid() and public.account_is_active()
  ) then raise exception 'Listing unavailable.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'proposal', (select to_jsonb(r) from private.listing_revisions r where r.id = listing_id),
    'feedback', (select case when decision = 'rejected' then note else null end
      from private.moderation_log where private.moderation_log.listing_id = listing_edit_state.listing_id and is_edit order by id desc limit 1)
  );
end;
$$;

create function public.pending_edit_ids() returns uuid[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(id), '{}'::uuid[]) from private.listing_revisions
  where public.is_admin() or (owner_id = auth.uid() and public.account_is_active())
$$;

create function public.review_queue_ids() returns uuid[]
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return array(
    select l.id from public.listings l left join private.listing_revisions r on r.id = l.id
    where l.status = 'pending' or r.id is not null order by coalesce(r.updated_at, l.updated_at) desc, l.id
  );
end;
$$;

create or replace function public.review_listing(listing_id uuid, approve boolean, note text default '') returns void
language plpgsql security definer set search_path = ''
as $$
declare
  current_listing public.listings%rowtype;
  proposal private.listing_revisions%rowtype;
  decision public.listing_status := case when approve then 'approved' else 'rejected' end;
  feedback text := case when approve then '' else btrim(coalesce(note, '')) end;
  is_revision boolean;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if approve is null or (not approve and char_length(feedback) not between 1 and 500) then
    raise exception 'Enter a review note of up to 500 characters.';
  end if;
  select * into current_listing from public.listings where id = listing_id for update;
  select * into proposal from private.listing_revisions where id = listing_id;
  is_revision := found;
  if is_revision then
    if approve then
      perform private.check_submission(jsonb_populate_record(null::public.listings, to_jsonb(proposal)));
      update public.listings set title = proposal.title, description = proposal.description, address = proposal.address,
        latitude = proposal.latitude, longitude = proposal.longitude, monthly_rent = proposal.monthly_rent,
        contact_name = proposal.contact_name, phone = proposal.phone, email = proposal.email,
        facebook_url = proposal.facebook_url, photo_paths = proposal.photo_paths
      where id = listing_id;
    end if;
    delete from private.listing_revisions where id = listing_id;
  elsif current_listing.status = 'pending' then
    if approve then perform private.check_submission(current_listing); end if;
    update public.listings set status = decision, review_note = feedback where id = listing_id;
  else
    raise exception 'This listing has already left the review queue.';
  end if;
  insert into private.moderation_log (listing_id, admin_id, decision, note, is_edit)
  values (listing_id, auth.uid(), decision, feedback, is_revision);
end;
$$;

create function public.admin_users() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(account) order by account.display_name, account.id), '[]'::jsonb)
    from (select u.id, coalesce(u.email, '') as email,
      coalesce(nullif(p.display_name, ''), nullif(split_part(u.email, '@', 1), ''), 'Account') as display_name,
      case when a.user_id is not null then 'admin' else 'landlord' end as role,
      private.landlord_active(u.id) as active,
      (select count(*) from public.listings l where l.owner_id = u.id) as listings
      from auth.users u left join private.admins a on a.user_id = u.id
      left join public.landlord_profiles p on p.user_id = u.id
      where not u.is_anonymous) account
  );
end;
$$;

create function public.set_landlord_active(account_id uuid, active boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if active is null or not exists (select 1 from auth.users where id = account_id and not is_anonymous)
    or exists (select 1 from private.admins where user_id = account_id) then
    raise exception 'Landlord account unavailable.';
  end if;
  if active then delete from private.suspended_landlords where user_id = account_id;
  else insert into private.suspended_landlords (user_id) values (account_id) on conflict do nothing;
  end if;
end;
$$;

create function public.set_listing_hidden(listing_id uuid, hidden boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if hidden is null then raise exception 'Choose a visibility setting.'; end if;
  update public.listings set hidden_at = case when hidden then coalesce(hidden_at, now()) else null end where id = listing_id;
  if not found then raise exception 'Listing unavailable.'; end if;
end;
$$;

revoke execute on function private.landlord_active(uuid), private.revision_uses_photo(text), private.check_submission(public.listings) from public, anon, authenticated;
grant execute on function private.landlord_active(uuid) to anon, authenticated;
grant execute on function private.revision_uses_photo(text) to authenticated;
revoke execute on function public.account_is_active(), public.submit_listing_revision(uuid,jsonb), public.listing_edit_state(uuid), public.pending_edit_ids(), public.review_queue_ids(), public.admin_users(), public.set_landlord_active(uuid,boolean), public.set_listing_hidden(uuid,boolean) from public, anon, authenticated;
grant execute on function public.account_is_active() to anon, authenticated;
grant execute on function public.submit_listing_revision(uuid,jsonb), public.listing_edit_state(uuid), public.pending_edit_ids(), public.review_queue_ids(), public.admin_users(), public.set_landlord_active(uuid,boolean), public.set_listing_hidden(uuid,boolean) to authenticated;

