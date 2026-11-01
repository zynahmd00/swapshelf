-- 002_rls_policies.sql
-- Baseline RLS. All privileged transitions must be performed server-side.

alter table public.areas enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.books enable row level security;
alter table public.book_listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.wishlists enable row level security;
alter table public.exchanges enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.user_blocks enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_events enable row level security;

create policy "areas readable by everyone" on public.areas for select using (is_active = true);
create policy "categories readable by everyone" on public.categories for select using (true);

create policy "profiles readable" on public.profiles for select using (true);
create policy "users insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "users update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "books readable" on public.books for select using (true);
create policy "authenticated users create catalogue entries" on public.books for insert to authenticated with check (created_by = auth.uid());
create policy "creator updates catalogue entry" on public.books for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());

create policy "available listings readable" on public.book_listings for select using (
  status = 'available' or owner_id = auth.uid()
);
create policy "owners create listings" on public.book_listings for insert to authenticated with check (owner_id = auth.uid());
create policy "owners update listings" on public.book_listings for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners delete listings" on public.book_listings for delete to authenticated using (owner_id = auth.uid());

create policy "listing images readable with listing" on public.listing_images for select using (
  exists (select 1 from public.book_listings l where l.id = listing_id and (l.status = 'available' or l.owner_id = auth.uid()))
);
create policy "owners manage listing images" on public.listing_images for all to authenticated using (
  exists (select 1 from public.book_listings l where l.id = listing_id and l.owner_id = auth.uid())
) with check (
  exists (select 1 from public.book_listings l where l.id = listing_id and l.owner_id = auth.uid())
);

create policy "users manage own wishlist" on public.wishlists for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "participants read exchanges" on public.exchanges for select to authenticated using (
  initiator_id = auth.uid() or recipient_id = auth.uid()
);
-- No client INSERT/UPDATE/DELETE policy for exchanges. Use validated server-side RPCs.

create policy "participants read conversations" on public.conversations for select to authenticated using (
  exists (select 1 from public.exchanges e where e.id = exchange_id and (e.initiator_id = auth.uid() or e.recipient_id = auth.uid()))
);
create policy "participants read messages" on public.messages for select to authenticated using (
  exists (
    select 1 from public.conversations c
    join public.exchanges e on e.id = c.exchange_id
    where c.id = conversation_id and (e.initiator_id = auth.uid() or e.recipient_id = auth.uid())
  )
);
create policy "participants send messages" on public.messages for insert to authenticated with check (
  sender_id = auth.uid() and exists (
    select 1 from public.conversations c
    join public.exchanges e on e.id = c.exchange_id
    where c.id = conversation_id
      and (e.initiator_id = auth.uid() or e.recipient_id = auth.uid())
      and e.status in ('accepted', 'handover_scheduled', 'one_side_confirmed')
  )
);

create policy "reviews publicly readable" on public.reviews for select using (true);
-- Review inserts should be handled by a server-side function validating completed exchange membership.

create policy "users manage own blocks" on public.user_blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
create policy "users create reports" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "reporters read own reports" on public.reports for select to authenticated using (reporter_id = auth.uid());
create policy "users read own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "users update own notifications" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "users read own audit events" on public.audit_events for select to authenticated using (actor_id = auth.uid());

-- Important: do not grant anon/authenticated direct write access to credit ledger tables.
