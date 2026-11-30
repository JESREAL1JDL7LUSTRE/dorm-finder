create view public.published_listings with (security_invoker = true) as
select l.* from public.listings l
where l.status = 'approved' and l.hidden_at is null and private.landlord_active(l.owner_id);

revoke all on public.published_listings from public, anon, authenticated;
grant select on public.published_listings to anon, authenticated;

