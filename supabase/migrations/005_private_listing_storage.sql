-- Private listing photo storage. Objects are served only with authorized signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "listing photo owner upload" on storage.objects;
create policy "listing photo owner upload" on storage.objects
for insert to authenticated with check (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and array_length(storage.foldername(name), 1) >= 2
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
);

drop policy if exists "listing photo owner or published read" on storage.objects;
create policy "listing photo owner or published read" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'listing-photos'
  and (
    (select auth.uid()) is not null and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
    or exists (
      select 1 from public.listing_images i
      where i.storage_path = name and public.listing_has_public_photo(i.listing_id)
    )
  )
);

drop policy if exists "listing photo owner delete when unpublished" on storage.objects;
create policy "listing photo owner delete when unpublished" on storage.objects
for delete to authenticated using (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
  and not exists (
    select 1 from public.listing_images i
    where i.storage_path = name and exists (
      select 1 from public.book_listings l
      where l.id = i.listing_id and l.status not in ('archived', 'removed')
    )
  )
);

-- No UPDATE policy: clients cannot replace an existing object through upsert.
-- Upload under {auth.uid()}/{listing_uuid}/{random_uuid}.{jpg|png|webp}; use a fresh
-- random name for each upload. Remove abandoned unassociated objects with a scheduled
-- server-side cleanup job after a retention window; do not grant client cross-user reads.
