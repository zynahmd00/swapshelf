-- SWAPSHELF security remediation. Forward-only; do not edit migrations 001-003.

-- Public profiles expose an explicit field allow-list. Raw profile rows are private
-- to their owner; trusted fields cannot be written by ordinary authenticated users.
alter table public.profiles add column if not exists anonymized_at timestamptz;
-- Keep historical references while allowing Auth user deletion to cascade the profile.
alter table public.book_listings add column owner_profile_id_snapshot uuid;
update public.book_listings set owner_profile_id_snapshot = owner_id where owner_profile_id_snapshot is null;
alter table public.book_listings alter column owner_id drop not null;
alter table public.book_listings drop constraint if exists book_listings_owner_id_fkey;
alter table public.book_listings add constraint book_listings_owner_id_fkey
  foreign key (owner_id) references public.profiles(id) on delete set null;

alter table public.exchanges add column initiator_id_snapshot uuid;
alter table public.exchanges add column recipient_id_snapshot uuid;
update public.exchanges set initiator_id_snapshot = initiator_id where initiator_id_snapshot is null;
update public.exchanges set recipient_id_snapshot = recipient_id where recipient_id_snapshot is null;
alter table public.exchanges alter column initiator_id drop not null;
alter table public.exchanges alter column recipient_id drop not null;
alter table public.exchanges drop constraint if exists exchanges_initiator_id_fkey;
alter table public.exchanges drop constraint if exists exchanges_recipient_id_fkey;
alter table public.exchanges add constraint exchanges_initiator_id_fkey
  foreign key (initiator_id) references public.profiles(id) on delete set null;
alter table public.exchanges add constraint exchanges_recipient_id_fkey
  foreign key (recipient_id) references public.profiles(id) on delete set null;

alter table public.messages add column sender_profile_id_snapshot uuid;
update public.messages set sender_profile_id_snapshot = sender_id where sender_profile_id_snapshot is null;
alter table public.messages alter column sender_id drop not null;
alter table public.messages drop constraint if exists messages_sender_id_fkey;
alter table public.messages add constraint messages_sender_id_fkey
  foreign key (sender_id) references public.profiles(id) on delete set null;

alter table public.reviews add column reviewer_profile_id_snapshot uuid;
alter table public.reviews add column reviewee_profile_id_snapshot uuid;
update public.reviews set reviewer_profile_id_snapshot = reviewer_id where reviewer_profile_id_snapshot is null;
update public.reviews set reviewee_profile_id_snapshot = reviewee_id where reviewee_profile_id_snapshot is null;
alter table public.reviews alter column reviewer_id drop not null;
alter table public.reviews alter column reviewee_id drop not null;
alter table public.reviews drop constraint if exists reviews_reviewer_id_fkey;
alter table public.reviews drop constraint if exists reviews_reviewee_id_fkey;
alter table public.reviews add constraint reviews_reviewer_id_fkey
  foreign key (reviewer_id) references public.profiles(id) on delete set null;
alter table public.reviews add constraint reviews_reviewee_id_fkey
  foreign key (reviewee_id) references public.profiles(id) on delete set null;

alter table public.reports add column reporter_profile_id_snapshot uuid;
update public.reports set reporter_profile_id_snapshot = reporter_id where reporter_profile_id_snapshot is null;
alter table public.reports alter column reporter_id drop not null;
alter table public.reports drop constraint if exists reports_reporter_id_fkey;
alter table public.reports add constraint reports_reporter_id_fkey
  foreign key (reporter_id) references public.profiles(id) on delete set null;

alter table public.credit_ledger add column user_profile_id_snapshot uuid;
update public.credit_ledger set user_profile_id_snapshot = user_id where user_profile_id_snapshot is null;
alter table public.credit_ledger alter column user_id drop not null;
alter table public.credit_ledger drop constraint if exists credit_ledger_user_id_fkey;
alter table public.credit_ledger add constraint credit_ledger_user_id_fkey
  foreign key (user_id) references public.profiles(id) on delete set null;

create index book_listings_owner_snapshot_idx on public.book_listings (owner_profile_id_snapshot) where owner_profile_id_snapshot is not null;
create index exchanges_initiator_snapshot_idx on public.exchanges (initiator_id_snapshot) where initiator_id_snapshot is not null;
create index exchanges_recipient_snapshot_idx on public.exchanges (recipient_id_snapshot) where recipient_id_snapshot is not null;
create index messages_sender_snapshot_idx on public.messages (sender_profile_id_snapshot) where sender_profile_id_snapshot is not null;
create index reviews_reviewer_snapshot_idx on public.reviews (reviewer_profile_id_snapshot) where reviewer_profile_id_snapshot is not null;
create index reviews_reviewee_snapshot_idx on public.reviews (reviewee_profile_id_snapshot) where reviewee_profile_id_snapshot is not null;
create index reports_reporter_snapshot_idx on public.reports (reporter_profile_id_snapshot) where reporter_profile_id_snapshot is not null;
create index credit_ledger_user_snapshot_idx on public.credit_ledger (user_profile_id_snapshot, created_at desc) where user_profile_id_snapshot is not null;

alter table public.books add constraint books_title_not_blank check (char_length(btrim(title)) > 0) not valid;
alter table public.books add constraint books_normalized_title_not_blank check (char_length(btrim(normalized_title)) > 0) not valid;
alter table public.book_listings add constraint listing_edition_max_length check (edition is null or char_length(edition) <= 160) not valid;
alter table public.reports add constraint reports_reason_max_length check (char_length(reason) between 1 and 120) not valid;
drop policy if exists "profiles readable" on public.profiles;
drop policy if exists "users insert own profile" on public.profiles;
drop policy if exists "users update own profile" on public.profiles;

create policy "users read own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()));
create policy "users insert own profile" on public.profiles
for insert to authenticated with check (
  id = (select auth.uid()) and phone_verified = false and anonymized_at is null
);
create policy "users update safe fields on active profile" on public.profiles
for update to authenticated using (
  id = (select auth.uid()) and anonymized_at is null
) with check (
  id = (select auth.uid()) and anonymized_at is null
);

revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (id, username, display_name, avatar_url, area_id, bio)
  on public.profiles to authenticated;
grant update (display_name, avatar_url, area_id, bio)
  on public.profiles to authenticated;
grant all on public.profiles to service_role;

create or replace view public.public_profiles
with (security_barrier = true) as
select p.id as profile_id,
       p.display_name,
       p.avatar_url,
       p.bio,
       a.name as area_name
from public.profiles p
left join public.areas a on a.id = p.area_id and a.is_active = true;
revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to anon, authenticated;

-- The ledger view returns only the caller's aggregate balances.
create or replace view public.credit_balances
with (security_invoker = true) as
select p.id as user_id,
       coalesce(sum(case when l.bucket = 'available' then l.amount else 0 end), 0)::bigint as available_balance,
       coalesce(sum(case when l.bucket = 'reserved' then l.amount else 0 end), 0)::bigint as reserved_balance
from public.profiles p
left join public.credit_ledger l on l.user_id = p.id
where p.id = auth.uid()
group by p.id;
revoke all on public.credit_balances from public, anon, authenticated;
grant select on public.credit_balances to authenticated;
revoke insert, update, delete on public.credit_ledger from public, anon, authenticated;
grant select on public.credit_ledger to authenticated;
grant all on public.credit_ledger to service_role;

-- Shared catalogue rows may be created, but never edited/deleted by ordinary users.
alter table public.books alter column created_by set default auth.uid();
drop policy if exists "creator updates catalogue entry" on public.books;
drop policy if exists "authenticated users create catalogue entries" on public.books;
create policy "active users create catalogue entries" on public.books
for insert to authenticated with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
);
revoke insert, update, delete on public.books from public, anon, authenticated;
grant select on public.books to anon, authenticated;
grant insert (title, normalized_title, author, isbn, language, category_id, description)
  on public.books to authenticated;
grant all on public.books to service_role;

-- Listing status and ownership are server-controlled. Owners can update only
-- descriptive/exchange-preference fields; new listings go through publish_listing.
alter table public.book_listings add column if not exists published_at timestamptz;
alter table public.listing_images add column if not exists physical_photo_attested_at timestamptz;

-- Definer helper prevents mutually recursive listing/image RLS checks.
create or replace function public.listing_has_public_photo(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.book_listings l
    join public.listing_images i on i.listing_id = l.id
    where l.id = p_listing_id and l.status = 'available'
      and i.physical_photo_attested_at is not null
  );
$$;
revoke all on function public.listing_has_public_photo(uuid) from public;
grant execute on function public.listing_has_public_photo(uuid) to anon, authenticated;

drop policy if exists "available listings readable" on public.book_listings;
drop policy if exists "owners update listings" on public.book_listings;
create policy "published listings and owner rows readable" on public.book_listings
for select using (
  public.listing_has_public_photo(id) or owner_id = (select auth.uid())
);
create policy "active owners update safe listing fields" on public.book_listings
for update to authenticated using (
  owner_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null
  )
) with check (
  owner_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null
  ) and (area_id is null or exists (select 1 from public.areas a where a.id = area_id and a.is_active and a.city = 'Dhaka'))
);
drop policy if exists "listing images readable with listing" on public.listing_images;
create policy "verified listing images readable with listing" on public.listing_images
for select using (
  public.listing_has_public_photo(listing_id)
  or exists (select 1 from public.book_listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
);
drop policy if exists "owners manage listing images" on public.listing_images;
create policy "active owners manage listing image rows" on public.listing_images
for all to authenticated using (
  exists (select 1 from public.book_listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
) with check (
  exists (select 1 from public.book_listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
);

revoke insert, update, delete on public.book_listings from public, anon, authenticated;
revoke insert, update, delete on public.listing_images from public, anon, authenticated;
grant select on public.book_listings, public.listing_images to anon, authenticated;
grant update (condition, edition, description, area_id, exchange_mode, credit_value)
  on public.book_listings to authenticated;
grant all on public.book_listings, public.listing_images to service_role;

create or replace function public.publish_listing(
  p_listing_id uuid,
  p_book_id uuid,
  p_condition public.book_condition,
  p_edition text,
  p_description text,
  p_area_id uuid,
  p_exchange_mode public.exchange_mode,
  p_credit_value integer,
  p_storage_path text,
  p_attest_physical_book_photo boolean
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, storage, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_mime text;
  v_size bigint;
begin
  if v_user_id is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_attest_physical_book_photo is distinct from true then
    raise exception 'physical book photo attestation is required' using errcode = '22023';
  end if;
  perform 1 from public.profiles p where p.id = v_user_id and p.anonymized_at is null for update;
  if not found then
    raise exception 'active profile required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.areas a where a.id = p_area_id and a.is_active and a.city = 'Dhaka') then
    raise exception 'active Dhaka area required' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 1200 then
    raise exception 'description is too long' using errcode = '22023';
  end if;
  if p_edition is not null and char_length(p_edition) > 160 then
    raise exception 'edition is too long' using errcode = '22023';
  end if;
  if p_storage_path is null or p_storage_path not like v_user_id::text || '/' || p_listing_id::text || '/%' then
    raise exception 'photo path must be scoped to the owner and listing' using errcode = '22023';
  end if;
  select (o.metadata->>'mimetype'), nullif(o.metadata->>'size', '')::bigint
    into v_mime, v_size
    from storage.objects o
   where o.bucket_id = 'listing-photos' and o.name = p_storage_path;
  if v_mime not in ('image/jpeg', 'image/png', 'image/webp') or v_size is null or v_size < 1 or v_size > 8388608 then
    raise exception 'an uploaded JPEG, PNG, or WebP photo up to 8 MiB is required' using errcode = '22023';
  end if;

  insert into public.book_listings (
    id, book_id, owner_id, condition, edition, description, area_id,
    exchange_mode, credit_value, status, published_at
  ) values (
    p_listing_id, p_book_id, v_user_id, p_condition, p_edition, p_description, p_area_id,
    p_exchange_mode, p_credit_value, 'available', now()
  );
  insert into public.listing_images (listing_id, storage_path, sort_order, physical_photo_attested_at)
  values (p_listing_id, p_storage_path, 0, now());
  return p_listing_id;
end;
$$;
revoke all on function public.publish_listing(uuid, uuid, public.book_condition, text, text, uuid, public.exchange_mode, integer, text, boolean) from public, anon;
grant execute on function public.publish_listing(uuid, uuid, public.book_condition, text, text, uuid, public.exchange_mode, integer, text, boolean) to authenticated;

create or replace function public.add_listing_photo(
  p_listing_id uuid,
  p_storage_path text,
  p_attest_physical_book_photo boolean
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, storage, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_image_id uuid;
  v_mime text;
  v_size bigint;
begin
  if v_user_id is null or p_attest_physical_book_photo is distinct from true then
    raise exception 'authenticated physical photo attestation required' using errcode = '42501';
  end if;
  perform 1 from public.profiles p where p.id = v_user_id and p.anonymized_at is null for update;
  if not found then
    raise exception 'active profile required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.book_listings l where l.id = p_listing_id and l.owner_id = v_user_id) then
    raise exception 'listing owner required' using errcode = '42501';
  end if;
  if p_storage_path is null or p_storage_path not like v_user_id::text || '/' || p_listing_id::text || '/%' then
    raise exception 'photo path must be scoped to the owner and listing' using errcode = '22023';
  end if;
  select o.metadata->>'mimetype', nullif(o.metadata->>'size', '')::bigint
    into v_mime, v_size from storage.objects o
   where o.bucket_id = 'listing-photos' and o.name = p_storage_path;
  if v_mime not in ('image/jpeg', 'image/png', 'image/webp') or v_size is null or v_size < 1 or v_size > 8388608 then
    raise exception 'valid uploaded photo required' using errcode = '22023';
  end if;
  insert into public.listing_images (listing_id, storage_path, sort_order, physical_photo_attested_at)
  values (p_listing_id, p_storage_path,
          coalesce((select max(i.sort_order) + 1 from public.listing_images i where i.listing_id = p_listing_id), 0), now())
  returning id into v_image_id;
  return v_image_id;
end;
$$;
revoke all on function public.add_listing_photo(uuid, text, boolean) from public, anon;
grant execute on function public.add_listing_photo(uuid, text, boolean) to authenticated;

create or replace function public.archive_my_listing(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  perform 1 from public.profiles p where p.id = auth.uid() and p.anonymized_at is null for update;
  if not found then raise exception 'active owner required' using errcode = '42501'; end if;
  update public.book_listings
     set status = 'archived', updated_at = now()
   where id = p_listing_id and owner_id = auth.uid() and status = 'available'
     and exists (select 1 from public.profiles p where p.id = auth.uid() and p.anonymized_at is null);
  if not found then raise exception 'active owner and available listing required' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.archive_my_listing(uuid) from public, anon;
grant execute on function public.archive_my_listing(uuid) to authenticated;

-- Report target snapshots allow referenced rows to be deleted without losing context
-- or violating report_has_target when the deleted row was the only target.
alter table public.reports add column if not exists target_snapshot jsonb not null default '{}'::jsonb;
alter table public.reports drop constraint if exists report_has_target;
alter table public.reports add constraint report_has_target check (
  reported_user_id is not null or listing_id is not null or exchange_id is not null
  or target_snapshot <> '{}'::jsonb
);
revoke all on public.reports from public, anon, authenticated;
grant select on public.reports to authenticated;
grant insert (reporter_id, reported_user_id, listing_id, exchange_id, reason, details)
  on public.reports to authenticated;
grant all on public.reports to service_role;

create or replace function public.capture_report_target_snapshot()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_table_name = 'profiles' then
    update public.reports
       set target_snapshot = target_snapshot || jsonb_build_object('reported_user', jsonb_build_object(
         'profile_id', old.id, 'display_name', old.display_name
       ))
     where reported_user_id = old.id;
  elsif tg_table_name = 'book_listings' then
    update public.reports r
       set target_snapshot = target_snapshot || jsonb_build_object('listing', jsonb_build_object(
         'listing_id', old.id, 'book_id', old.book_id,
         'book_title', (select b.title from public.books b where b.id = old.book_id),
         'author', (select b.author from public.books b where b.id = old.book_id),
         'condition', old.condition, 'status', old.status
       ))
     where r.listing_id = old.id;
  elsif tg_table_name = 'exchanges' then
    update public.reports r
       set target_snapshot = target_snapshot || jsonb_build_object('exchange', jsonb_build_object(
         'exchange_id', old.id, 'initiator_id', old.initiator_id, 'recipient_id', old.recipient_id,
         'exchange_type', old.exchange_type, 'status', old.status, 'created_at', old.created_at
       ))
     where r.exchange_id = old.id;
  end if;
  return old;
end;
$$;
drop trigger if exists reports_snapshot_profile_target on public.profiles;
create trigger reports_snapshot_profile_target before delete on public.profiles
for each row execute function public.capture_report_target_snapshot();
drop trigger if exists reports_snapshot_listing_target on public.book_listings;
create trigger reports_snapshot_listing_target before delete on public.book_listings
for each row execute function public.capture_report_target_snapshot();
drop trigger if exists reports_snapshot_exchange_target on public.exchanges;
create trigger reports_snapshot_exchange_target before delete on public.exchanges
for each row execute function public.capture_report_target_snapshot();

create or replace function public.capture_profile_history_snapshot()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.book_listings set owner_profile_id_snapshot = old.id
    where owner_id = old.id and owner_profile_id_snapshot is null;
  update public.exchanges set initiator_id_snapshot = old.id
    where initiator_id = old.id and initiator_id_snapshot is null;
  update public.exchanges set recipient_id_snapshot = old.id
    where recipient_id = old.id and recipient_id_snapshot is null;
  update public.messages set sender_profile_id_snapshot = old.id
    where sender_id = old.id and sender_profile_id_snapshot is null;
  update public.reviews set reviewer_profile_id_snapshot = old.id
    where reviewer_id = old.id and reviewer_profile_id_snapshot is null;
  update public.reviews set reviewee_profile_id_snapshot = old.id
    where reviewee_id = old.id and reviewee_profile_id_snapshot is null;
  update public.reports set reporter_profile_id_snapshot = old.id
    where reporter_id = old.id and reporter_profile_id_snapshot is null;
  update public.credit_ledger set user_profile_id_snapshot = old.id
    where user_id = old.id and user_profile_id_snapshot is null;
  return old;
end;
$$;
drop trigger if exists profiles_snapshot_history_before_delete on public.profiles;
create trigger profiles_snapshot_history_before_delete before delete on public.profiles
for each row execute function public.capture_profile_history_snapshot();

-- Keep historical participant/profile IDs stable while replacing personal profile data.
create or replace function public.anonymize_profile(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform 1 from public.profiles p where p.id = p_user_id for update;
  if not found then raise exception 'profile not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.profiles p where p.id = p_user_id and p.anonymized_at is not null) then
    return;
  end if;
  update public.book_listings
     set status = 'archived', updated_at = now()
   where owner_id = p_user_id and status = 'available';
  update public.profiles
     set username = 'deleted-' || replace(id::text, '-', ''),
         display_name = 'Deleted reader',
         avatar_url = null,
         bio = null,
         area_id = null,
         phone_verified = false,
         anonymized_at = now()
   where id = p_user_id and anonymized_at is null;
  if found then
    insert into public.audit_events (actor_id, action, resource_type, resource_id, metadata)
    values (p_user_id, 'account.anonymized', 'profile', p_user_id, '{}'::jsonb);
  end if;
end;
$$;
revoke all on function public.anonymize_profile(uuid) from public, anon, authenticated;
grant execute on function public.anonymize_profile(uuid) to service_role;

-- No raw client changes to notification text or trusted fields.
revoke update on public.notifications from public, anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Anonymized profiles cannot continue making account-owned writes with old sessions.
drop policy if exists "users manage own wishlist" on public.wishlists;
create policy "active users manage own wishlist" on public.wishlists for all to authenticated
using (user_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null))
with check (user_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null));

drop policy if exists "participants send messages" on public.messages;
create policy "active participants send messages" on public.messages for insert to authenticated with check (
  sender_id = (select auth.uid()) and exists (
    select 1 from public.conversations c join public.exchanges e on e.id = c.exchange_id
    where c.id = conversation_id
      and (e.initiator_id = (select auth.uid()) or e.recipient_id = (select auth.uid()))
      and e.status in ('accepted', 'handover_scheduled', 'one_side_confirmed')
  ) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
);

drop policy if exists "users manage own blocks" on public.user_blocks;
create policy "active users manage own blocks" on public.user_blocks for all to authenticated
using (blocker_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null))
with check (blocker_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null));

drop policy if exists "users create reports" on public.reports;
create policy "active users create reports" on public.reports for insert to authenticated with check (
  reporter_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null)
);

drop policy if exists "users update own notifications" on public.notifications;
create policy "active users mark own notifications read" on public.notifications for update to authenticated
using (user_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null))
with check (user_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.anonymized_at is null));

-- Make SQL privileges explicit too: RLS does not govern TRUNCATE and policies do
-- not grant/revoke table privileges. This also removes any permissive defaults.
revoke all privileges on table
  public.areas, public.profiles, public.categories, public.books, public.book_listings,
  public.listing_images, public.wishlists, public.exchanges, public.conversations,
  public.messages, public.reviews, public.user_blocks, public.reports,
  public.notifications, public.audit_events, public.credit_ledger
from public, anon, authenticated;
revoke truncate, references, trigger on table storage.objects from public, anon, authenticated;

grant select on public.areas, public.categories, public.books, public.book_listings,
  public.listing_images, public.reviews to anon, authenticated;
grant select on public.profiles, public.wishlists, public.exchanges, public.conversations,
  public.messages, public.user_blocks, public.reports, public.notifications,
  public.audit_events, public.credit_ledger to authenticated;
grant insert (id, username, display_name, avatar_url, area_id, bio) on public.profiles to authenticated;
grant update (display_name, avatar_url, area_id, bio) on public.profiles to authenticated;
grant insert (title, normalized_title, author, isbn, language, category_id, description) on public.books to authenticated;
grant update (condition, edition, description, area_id, exchange_mode, credit_value) on public.book_listings to authenticated;
grant select, insert, update, delete on public.wishlists, public.user_blocks to authenticated;
grant insert (conversation_id, sender_id, body) on public.messages to authenticated;
grant insert (reporter_id, reported_user_id, listing_id, exchange_id, reason, details) on public.reports to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select on public.public_profiles to anon, authenticated;
grant select on public.credit_balances to authenticated;
grant all privileges on table
  public.areas, public.profiles, public.categories, public.books, public.book_listings,
  public.listing_images, public.wishlists, public.exchanges, public.conversations,
  public.messages, public.reviews, public.user_blocks, public.reports,
  public.notifications, public.audit_events, public.credit_ledger
to service_role;

-- Access tokens are JWTs and may remain cryptographically valid until expiry after
-- account deletion. Reject deleted/revoked sessions from sensitive user-owned data.
create or replace function public.has_active_auth_session()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, auth
as $$
  select exists (
    select 1 from auth.sessions s
    where s.id = nullif(auth.jwt()->>'session_id', '')::uuid
      and s.user_id = auth.uid()
  );
$$;
revoke all on function public.has_active_auth_session() from public, anon;
grant execute on function public.has_active_auth_session() to authenticated;

create policy "active auth session required" on public.profiles as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.wishlists as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.exchanges as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.conversations as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.messages as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.user_blocks as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.reports as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.notifications as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.audit_events as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
create policy "active auth session required" on public.credit_ledger as restrictive for all to authenticated
using ((select public.has_active_auth_session())) with check ((select public.has_active_auth_session()));
