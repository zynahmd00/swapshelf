-- Storage policy helpers for listing photos.
-- Forward-only: migrations 001-005 remain unchanged.

-- Return only whether the current caller owns an active profile. Keeping this
-- lookup inside a definer function avoids granting Storage/anon access to raw
-- profile rows. It is not an object authorization by itself; each policy still
-- enforces bucket and owner-path rules.
create or replace function public.current_user_has_active_profile()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.profiles as p
    where p.id = auth.uid()
      and p.anonymized_at is null
  );
$$;

revoke all on function public.current_user_has_active_profile() from public, anon, authenticated;
grant execute on function public.current_user_has_active_profile() to anon, authenticated;

-- This helper authorizes only a specific photo row that is attested and belongs
-- to an available listing. It does not expose profile data or permit directory
-- reads, unassociated objects, or photos attached to private/archived listings.
create or replace function public.is_public_listing_photo(p_storage_path text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.listing_images as i
    join public.book_listings as l on l.id = i.listing_id
    where i.storage_path = p_storage_path
      and i.physical_photo_attested_at is not null
      and l.status = 'available'
  );
$$;

revoke all on function public.is_public_listing_photo(text) from public, anon, authenticated;
grant execute on function public.is_public_listing_photo(text) to anon, authenticated;

drop policy if exists "listing photo owner upload" on storage.objects;
create policy "listing photo owner upload" on storage.objects
for insert to authenticated with check (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and array_length(storage.foldername(name), 1) >= 2
  and (select public.current_user_has_active_profile())
);

drop policy if exists "listing photo owner or published read" on storage.objects;
create policy "listing photo owner or published read" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'listing-photos'
  and (
    (
      (select auth.uid()) is not null
      and (storage.foldername(name))[1] = (select auth.uid())::text
      and (select public.current_user_has_active_profile())
    )
    or (select public.is_public_listing_photo(name))
  )
);

drop policy if exists "listing photo owner delete when unpublished" on storage.objects;
create policy "listing photo owner delete when unpublished" on storage.objects
for delete to authenticated using (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.current_user_has_active_profile())
  and not exists (
    select 1
    from public.listing_images as i
    join public.book_listings as l on l.id = i.listing_id
    where i.storage_path = name
      and l.status not in ('archived', 'removed')
  )
);

-- No UPDATE policy: uploads cannot replace existing objects with upsert.
