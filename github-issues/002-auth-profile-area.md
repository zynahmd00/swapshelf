# [P0] Implement authentication, profile and Dhaka area selection

## Goal
Let readers create accounts and choose a discovery area.

## Scope
- Email authentication and Google OAuth configuration hooks.
- Profile creation/editing.
- Username uniqueness.
- Area selector populated from `areas`.
- Account deletion entry point.

## Acceptance criteria
- Authenticated user can create/update only their profile.
- Unauthenticated users cannot access private app routes.
- User can choose a Dhaka area without sharing exact address.
- RLS tests cover cross-user access.
