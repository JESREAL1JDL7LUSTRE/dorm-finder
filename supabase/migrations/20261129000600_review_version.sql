create function public.review_submission(listing_id uuid, approve boolean, note text, expected_version timestamptz) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  base_version timestamptz;
  proposal_version timestamptz;
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  select l.updated_at into base_version from public.listings l where l.id = listing_id for update;
  if not found then raise exception 'This listing has already left the review queue.'; end if;
  select r.updated_at into proposal_version from private.listing_revisions r where r.id = listing_id;
  if expected_version is distinct from coalesce(proposal_version, base_version) then
    raise exception 'This submission changed. Reopen it before recording a new decision.';
  end if;
  perform public.review_listing(listing_id, approve, note);
end;
$$;

revoke execute on function public.review_submission(uuid,boolean,text,timestamptz) from public, anon, authenticated;
grant execute on function public.review_submission(uuid,boolean,text,timestamptz) to authenticated;

