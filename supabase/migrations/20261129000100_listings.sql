create schema if not exists private;

create table private.admins (
  user_id uuid primary key references auth.users on delete cascade
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from private.admins where user_id = auth.uid()) $$;

create type public.listing_status as enum ('draft', 'pending', 'approved', 'rejected');

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  address text not null check (char_length(btrim(address)) between 3 and 200),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  monthly_rent integer check (monthly_rent between 1 and 10000000),
  contact_name text not null default '' check (char_length(contact_name) <= 100),
  phone text not null default '' check (phone = '' or phone ~ '^\+?[0-9 ()-]{7,28}$'),
  email text not null default '' check (email = '' or (char_length(email) <= 254 and email ~ '^[^[:space:]?&@]+@[^[:space:]?&@]+\.[^[:space:]?&@]+$')),
  facebook_url text not null default '' check (facebook_url = '' or (
    char_length(facebook_url) <= 500 and facebook_url ~ '^https://(www\.|m\.)?facebook\.com/[^[:space:]]+$'
  )),
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 6 and array_position(photo_paths, null) is null),
  status public.listing_status not null default 'draft',
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index listings_owner on public.listings (owner_id);
create index listings_status on public.listings (status, updated_at desc);

alter table public.listings enable row level security;

create policy "Read public, own, or moderated listings" on public.listings
for select to anon, authenticated using (
  status = 'approved' or owner_id = (select auth.uid()) or (select public.is_admin())
);
create policy "Landlords create their own drafts" on public.listings
for insert to authenticated with check (
  owner_id = (select auth.uid()) and status = 'draft' and not (select public.is_admin())
);
create policy "Landlords edit their own listings outside review" on public.listings
for update to authenticated using (
  owner_id = (select auth.uid()) and status <> 'pending' and not (select public.is_admin())
)
with check (owner_id = (select auth.uid()) and status = 'draft' and not (select public.is_admin()));

revoke all on public.listings from public, anon, authenticated;
grant select on public.listings to anon, authenticated;
grant insert (id, title, description, address, latitude, longitude, monthly_rent, contact_name, phone, email, facebook_url, photo_paths)
  on public.listings to authenticated;
grant update (title, description, address, latitude, longitude, monthly_rent, contact_name, phone, email, facebook_url, photo_paths)
  on public.listings to authenticated;

create function private.prepare_listing() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.photo_paths) as photo(path)
    where left(path, length(new.owner_id::text || '/' || new.id::text || '/'))
      <> new.owner_id::text || '/' || new.id::text || '/'
  ) then
    raise exception 'Choose photos attached to this listing.';
  end if;
  if tg_op = 'UPDATE' then
    new.status := 'draft';
    new.review_note := '';
  end if;
  return new;
end;
$$;

create trigger prepare_listing before insert or update of
  title, description, address, latitude, longitude, monthly_rent, contact_name, phone, email, facebook_url, photo_paths
on public.listings for each row execute function private.prepare_listing();

create function private.touch_listing() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end; $$;

create trigger touch_listing before update on public.listings
for each row execute function private.touch_listing();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', false, 8388608, array['image/jpeg','image/png','image/webp','image/heic','image/heif']);

-- Draft uploads are staged under the authenticated user's prefix.
create policy "Landlords upload into their own folder" on storage.objects
for insert to authenticated with check (
  bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and not (select public.is_admin())
);

create policy "Read authorized listing photos" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'listing-photos' and (
    (storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())
    or exists (select 1 from public.listings l where l.status = 'approved' and name = any(l.photo_paths))
  )
);

create policy "Landlords clean up unreferenced uploads" on storage.objects
for delete to authenticated using (
  bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (select 1 from public.listings l where name = any(l.photo_paths))
);

create function public.submit_listing(listing_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare listing public.listings%rowtype;
begin
  select * into listing from public.listings where id = listing_id and owner_id = auth.uid() for update;
  if not found or (select public.is_admin()) then raise exception 'Listing unavailable.'; end if;
  if listing.status = 'pending' then return; end if;
  if listing.status <> 'draft' then raise exception 'Save your changes before submitting.'; end if;
  if cardinality(listing.photo_paths) = 0 or not exists (
    select 1 from unnest(listing.photo_paths) as photo(path)
    join storage.objects o on o.bucket_id = 'listing-photos' and o.name = photo.path
  ) or exists (
    select 1 from unnest(listing.photo_paths) as photo(path)
    where not exists (select 1 from storage.objects o where o.bucket_id = 'listing-photos' and o.name = photo.path)
  ) then raise exception 'Attach at least one photo before submitting.'; end if;
  if listing.phone = '' and listing.email = '' and listing.facebook_url = '' then
    raise exception 'Add a public contact method before submitting.';
  end if;
  update public.listings set status = 'pending', review_note = '' where id = listing_id;
end;
$$;

create table private.moderation_log (
  id bigint generated always as identity primary key,
  listing_id uuid not null references public.listings on delete cascade,
  admin_id uuid references auth.users on delete set null,
  decision public.listing_status not null,
  note text not null,
  occurred_at timestamptz not null default now()
);

create function public.review_listing(listing_id uuid, approve boolean, note text default '') returns void
language plpgsql security definer set search_path = ''
as $$
declare
  decision public.listing_status := case when approve then 'approved' else 'rejected' end;
  feedback text := case when approve then '' else btrim(coalesce(note, '')) end;
begin
  if not (select public.is_admin()) then raise exception 'Admin access required.' using errcode = '42501'; end if;
  if approve is null or (not approve and char_length(feedback) not between 1 and 500) then
    raise exception 'Enter a review note of up to 500 characters.';
  end if;
  update public.listings set status = decision, review_note = feedback
  where id = listing_id and status = 'pending';
  if not found then raise exception 'This listing has already left the review queue.'; end if;
  insert into private.moderation_log (listing_id, admin_id, decision, note)
  values (listing_id, auth.uid(), decision, feedback);
end;
$$;

revoke execute on function public.is_admin(), public.submit_listing(uuid), public.review_listing(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.submit_listing(uuid), public.review_listing(uuid, boolean, text) to authenticated;

