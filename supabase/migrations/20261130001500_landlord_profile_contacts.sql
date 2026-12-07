begin;

lock table public.listings, private.listing_revisions in access exclusive mode;

-- Preserve any legacy contacts that a landlord has not published on their profile.
do $$
begin
  if exists (
    select 1
    from (
      select owner_id, contact_name, phone, email, facebook_url from public.listings
      union all
      select owner_id, contact_name, phone, email, facebook_url from private.listing_revisions
    ) c
    left join public.landlord_profiles p on p.user_id = c.owner_id
    where (nullif(btrim(c.contact_name), '') is not null and btrim(c.contact_name) is distinct from p.display_name)
      or (c.phone <> '' and c.phone is distinct from p.public_phone)
      or (c.email <> '' and c.email is distinct from p.public_email)
      or (c.facebook_url <> '' and c.facebook_url is distinct from p.facebook_url)
  ) then
    raise exception 'Review legacy listing contacts and publish the intended values on landlord profiles before removing them.';
  end if;
end;
$$;

drop view public.published_listings;
drop trigger prepare_listing on public.listings;
drop trigger touch_listing on public.listings;

alter table public.listings
  drop column contact_name, drop column phone, drop column email, drop column facebook_url;
alter table private.listing_revisions
  drop column contact_name, drop column phone, drop column email, drop column facebook_url;

create trigger prepare_listing before insert or update of
  title, description, address, latitude, longitude, monthly_rent, photo_paths
on public.listings for each row execute function private.prepare_listing();

create trigger touch_listing before update of
  title, description, address, latitude, longitude, monthly_rent, photo_paths, status, review_note, hidden_at
on public.listings for each row execute function private.touch_listing();

create view public.published_listings with (security_invoker = true) as
select l.* from public.listings l
where l.status = 'approved' and l.hidden_at is null and private.landlord_active(l.owner_id);

revoke all on public.published_listings from public, anon, authenticated;
grant select on public.published_listings to anon, authenticated;

create or replace function private.check_submission(listing public.listings) returns void
language plpgsql set search_path = ''
as $$
begin
  if cardinality(listing.photo_paths) = 0 or exists (
    select 1 from unnest(listing.photo_paths) as photo(path)
    where not starts_with(path, listing.owner_id::text || '/' || listing.id::text || '/')
      or not exists (select 1 from storage.objects o where o.bucket_id = 'listing-photos' and o.name = photo.path)
  ) then raise exception 'Attach photos belonging to this listing before submitting.'; end if;
  if not exists (
    select 1 from public.landlord_profiles p where p.user_id = listing.owner_id
      and (p.public_phone <> '' or p.public_email <> '' or p.facebook_url <> '' or p.instagram_url <> '' or p.messenger_url <> '')
  ) then raise exception 'Add a public contact method to your landlord profile before submitting.'; end if;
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
        photo_paths = proposal.photo_paths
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

commit;
