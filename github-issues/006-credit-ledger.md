# [P0] Implement safe credit exchange ledger

## Goal
Support credit-based book exchanges without client-editable balances.

## Scope
- Append-only ledger.
- Derived available/reserved balances.
- Atomic reserve/release/settle RPCs.
- Idempotency and row locking.
- Dispute freeze.

## Acceptance criteria
- Client cannot insert/update/delete ledger entries.
- Credits are reserved on accepted request.
- Cancellation releases reservation.
- Settlement occurs only after both handover confirmations.
- Concurrent requests cannot overspend credits.
- Duplicate callbacks cannot double-settle.
- No credit purchase, withdrawal or cash transfer in MVP.
