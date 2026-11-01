-- 001_initial_schema.sql
-- SWAPSHELF initial schema. Review before production deployment.

create extension if not exists pgcrypto;

do $$ begin
  create type public.book_condition as enum ('like_new', 'good', 'fair');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.exchange_mode as enum ('direct', 'credits', 'both');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_status as enum ('available', 'reserved', 'exchanged', 'archived', 'removed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.exchange_type as enum ('direct', 'credits');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.exchange_status as enum (
    'pending', 'accepted', 'handover_scheduled', 'one_side_confirmed',
    'completed', 'rejected', 'cancelled', 'disputed', 'expired'
  );
exception when duplicate_object then null; end $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.areas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default 'Dhaka',
  region text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, city)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  avatar_url text,
  area_id uuid references public.areas(id) on delete set null,
  bio text check (char_length(bio) <= 300),
  phone_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  normalized_title text not null,
  author text,
  isbn text,
  language text not null default 'en',
  category_id uuid references public.categories(id) on delete set null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists books_title_search_idx on public.books using gin (to_tsvector('simple', normalized_title));
create index if not exists books_isbn_idx on public.books (isbn) where isbn is not null;

create table if not exists public.book_listings (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  condition public.book_condition not null,
  edition text,
  description text check (char_length(description) <= 1200),
  area_id uuid references public.areas(id) on delete set null,
  exchange_mode public.exchange_mode not null default 'both',
  credit_value integer check (credit_value between 1 and 20),
  status public.listing_status not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint credit_value_required check (
    (exchange_mode = 'direct' and credit_value is null)
    or (exchange_mode in ('credits', 'both') and credit_value is not null)
  )
);

create index if not exists listings_available_area_idx on public.book_listings (area_id, created_at desc) where status = 'available';
create index if not exists listings_owner_idx on public.book_listings (owner_id, created_at desc);
create index if not exists listings_book_idx on public.book_listings (book_id);

create table if not exists public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.book_listings(id) on delete cascade,
  storage_path text not null,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (listing_id, storage_path)
);

create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, book_id)
);

create table if not exists public.exchanges (
  id uuid primary key default gen_random_uuid(),
  initiator_id uuid not null references public.profiles(id) on delete restrict,
  recipient_id uuid not null references public.profiles(id) on delete restrict,
  exchange_type public.exchange_type not null,
  requested_listing_id uuid not null references public.book_listings(id) on delete restrict,
  offered_listing_id uuid references public.book_listings(id) on delete restrict,
  credit_amount integer check (credit_amount between 1 and 20),
  status public.exchange_status not null default 'pending',
  meetup_area_id uuid references public.areas(id) on delete set null,
  meetup_notes text check (char_length(meetup_notes) <= 500),
  initiator_confirmed_at timestamptz,
  recipient_confirmed_at timestamptz,
  accepted_at timestamptz,
  completed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint different_participants check (initiator_id <> recipient_id),
  constraint exchange_shape check (
    (exchange_type = 'direct' and offered_listing_id is not null and credit_amount is null)
    or (exchange_type = 'credits' and offered_listing_id is null and credit_amount is not null)
  )
);

create index if not exists exchanges_initiator_idx on public.exchanges (initiator_id, created_at desc);
create index if not exists exchanges_recipient_idx on public.exchanges (recipient_id, created_at desc);
create index if not exists exchanges_status_idx on public.exchanges (status, created_at desc);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null unique references public.exchanges(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  reviewee_id uuid not null references public.profiles(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (exchange_id, reviewer_id),
  constraint different_review_users check (reviewer_id <> reviewee_id)
);

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint cannot_block_self check (blocker_id <> blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  reported_user_id uuid references public.profiles(id) on delete set null,
  listing_id uuid references public.book_listings(id) on delete set null,
  exchange_id uuid references public.exchanges(id) on delete set null,
  reason text not null,
  details text check (char_length(details) <= 1500),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  constraint report_has_target check (reported_user_id is not null or listing_id is not null or exchange_id is not null)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger books_updated_at before update on public.books
for each row execute function public.set_updated_at();
create trigger listings_updated_at before update on public.book_listings
for each row execute function public.set_updated_at();
create trigger exchanges_updated_at before update on public.exchanges
for each row execute function public.set_updated_at();

-- Seed starter categories. These can be edited by admins later.
insert into public.categories (name, slug) values
 ('Fiction', 'fiction'),
 ('Non-fiction', 'non-fiction'),
 ('Academic', 'academic'),
 ('Science', 'science'),
 ('History', 'history'),
 ('Biography', 'biography'),
 ('Children', 'children'),
 ('Poetry', 'poetry'),
 ('Religion & Philosophy', 'religion-philosophy'),
 ('Other', 'other')
on conflict (slug) do nothing;

-- Starter Dhaka area labels. These are discovery areas, not verified inventory claims.
insert into public.areas (name, city, region) values
 ('Dhanmondi', 'Dhaka', 'Central Dhaka'),
 ('Mirpur', 'Dhaka', 'North-West Dhaka'),
 ('Uttara', 'Dhaka', 'North Dhaka'),
 ('Mohammadpur', 'Dhaka', 'West Dhaka'),
 ('Gulshan', 'Dhaka', 'North-Central Dhaka'),
 ('Banani', 'Dhaka', 'North-Central Dhaka'),
 ('Bashundhara', 'Dhaka', 'North-East Dhaka'),
 ('Old Dhaka', 'Dhaka', 'South Dhaka'),
 ('Lalmatia', 'Dhaka', 'Central Dhaka'),
 ('Farmgate', 'Dhaka', 'Central Dhaka'),
 ('Motijheel', 'Dhaka', 'South-Central Dhaka'),
 ('Badda', 'Dhaka', 'East Dhaka'),
 ('Rampura', 'Dhaka', 'East Dhaka'),
 ('Jatrabari', 'Dhaka', 'South-East Dhaka'),
 ('Tejgaon', 'Dhaka', 'Central Dhaka')
on conflict (name, city) do nothing;
