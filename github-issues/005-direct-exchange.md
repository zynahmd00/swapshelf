# [P0] Implement direct book-for-book exchange

## Goal
Allow two readers to propose and accept a direct swap.

## Scope
- Request exchange with requested listing and offered listing.
- Validate ownership, availability and compatible modes.
- State machine and cancellation/rejection.
- Reserve both listings while accepted.
- Two-sided handover confirmation.

## Acceptance criteria
- Users cannot request their own listing.
- Listings cannot be double-booked under concurrent requests.
- Exchange cannot complete with only one confirmation.
- All transitions are server-authorized and idempotent.
