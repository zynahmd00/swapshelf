# [P1] Add notifications and moderation tools

## Goal
Provide essential trust and safety operations.

## Scope
- In-app notifications.
- Email event hooks.
- Reports queue.
- Admin-only moderation role.
- Listing removal/suspension.
- Audit events.

## Acceptance criteria
- Users see only their own notifications and reports.
- Admin role is verified server-side, not from client metadata.
- Moderation actions are audited.
- Notification delivery is retry-safe.
