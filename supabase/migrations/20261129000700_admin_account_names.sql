create or replace function public.admin_users() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.' using errcode = '42501'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(account) order by account.role desc, account.display_name desc, account.id), '[]'::jsonb)
    from (select u.id, coalesce(u.email, '') as email,
      coalesce(nullif(p.display_name, ''), nullif(u.raw_user_meta_data->>'full_name', ''),
        nullif(split_part(u.email, '@', 1), ''), 'Account') as display_name,
      case when a.user_id is not null then 'admin' else 'landlord' end as role,
      private.landlord_active(u.id) as active,
      (select count(*) from public.listings l where l.owner_id = u.id) as listings
      from auth.users u left join private.admins a on a.user_id = u.id
      left join public.landlord_profiles p on p.user_id = u.id
      where not u.is_anonymous) account
  );
end;
$$;

