-- 003_credit_ledger.sql
-- Append-only credit ledger. No client write policies are created.
-- Amounts are signed integer units. Bucket separates spendable and reserved credits.

create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  exchange_id uuid references public.exchanges(id) on delete restrict,
  entry_group_id uuid not null,
  bucket text not null check (bucket in ('available', 'reserved')),
  amount integer not null check (amount <> 0),
  entry_type text not null check (entry_type in (
    'reserve', 'release', 'settlement_debit', 'settlement_credit', 'admin_adjustment'
  )),
  created_at timestamptz not null default now()
);

create index if not exists credit_ledger_user_bucket_idx on public.credit_ledger (user_id, bucket, created_at);
create index if not exists credit_ledger_exchange_idx on public.credit_ledger (exchange_id);

alter table public.credit_ledger enable row level security;

create policy "users read own credit ledger" on public.credit_ledger
for select to authenticated using (user_id = auth.uid());

-- Balance view is derived from ledger; clients must not write balances.
create or replace view public.credit_balances
with (security_invoker = true) as
select
  p.id as user_id,
  coalesce(sum(case when l.bucket = 'available' then l.amount else 0 end), 0)::bigint as available_balance,
  coalesce(sum(case when l.bucket = 'reserved' then l.amount else 0 end), 0)::bigint as reserved_balance
from public.profiles p
left join public.credit_ledger l on l.user_id = p.id
group by p.id;

-- A production implementation must add SECURITY DEFINER RPCs with a fixed search_path,
-- strict participant/listing/status checks, row locks (FOR UPDATE), idempotency keys,
-- and atomic ledger writes for:
-- 1. accepting a credit exchange and reserving requester credits;
-- 2. cancelling/rejecting/expiring and releasing reserved credits;
-- 3. completing after both users confirm, debiting reserved credits and crediting owner;
-- 4. freezing settlement on dispute.
-- Do not create client-side INSERT/UPDATE/DELETE policies for this table.
