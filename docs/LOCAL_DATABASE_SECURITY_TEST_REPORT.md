# SWAPSHELF local database security test report

**Latest run:** 2026-11-02 (Asia/Dhaka)
**Target:** Supabase CLI project `swapshelf-local`; API and database loopback only (`127.0.0.1`).
**Data:** Fresh disposable Auth identities and synthetic local fixtures. No hosted/shared project was used.

## Migration execution

- Confirmed the running database container was `supabase_db_swapshelf-local` and the API URL was `http://127.0.0.1:54321` before applying the migration.
- Migration history showed 001–005 applied and 006 pending.
- Applied only `006_storage_read_authorization.sql` with `supabase migration up --local`; verified 001–006 are now applied locally.
- No migration 001–005 was modified. No reset, hosted link, production endpoint, or production credential was used.
- The local service-role key was passed only in the test process environment; it was not printed or saved.

## Results

| Test | Status | Result |
| --- | --- | --- |
| Anonymous raw/public profile access | **PASS** | Raw `profiles` denied; public view returned only profile ID, display name, avatar URL, bio, and selected-area name. |
| User A versus User B authorization | **PASS** | Private profile and ledger rows were filtered; forged owner/profile IDs and unrelated listing writes were denied. Exchange/message rows were visible only to participants. |
| Profile field restrictions | **PASS** | Owner safe-field updates succeeded; `phone_verified` updates and forged profile inserts failed. |
| Listing ownership and status | **PASS** | Safe owner description edit and archive RPC succeeded; direct status escalation and unrelated-owner mutation were denied. Archived listings/photos were not publicly readable. |
| Catalogue permissions | **PASS** | Owner-created catalogue row used the caller ID; shared metadata edits and forged `created_by` were denied. |
| Storage upload/read/delete | **PASS** | Owner upload/read worked. Wrong owner paths and malformed shallow paths were denied. Unpublished and unattested objects were not publicly readable. An unrelated authenticated user and an anonymous user could read an attested image for an available listing. Unrelated deletion and owner deletion of an active listing image were denied; owner deletion of an unassociated upload succeeded. |
| Published photo signed URLs | **PASS** | Anonymous and unrelated authenticated users could issue a signed URL for an eligible published photo; the URL worked before expiry and failed after its one-second lifetime. No URL was issued for an arbitrary path or an archived listing photo. |
| Listing publication and rollback | **PASS** | Valid publication created an available listing and image association. Missing image, false attestation, invalid area, wrong owner path, corrupted MIME metadata, and oversized metadata were rejected with no listing row left behind. |
| Report target deletion | **PASS** | Deleting an unreferenced listing nulled the report FK and retained the report target snapshot. An earlier fixture with an exchange reference was correctly blocked by the FK. |
| Account deletion HTTP route | **PASS** | Same-origin unauthenticated request returned 401; authenticated cross-origin request returned 403; authenticated same-origin request completed with 200. The account had listing/photo, report, exchange, message, review, and ledger history. |
| Account anonymization/history/storage | **PASS** | The route anonymized the profile, archived associated private photo evidence, removed orphan uploads and source objects, deleted the Auth identity, and preserved historical snapshots without FK errors. |
| Existing JWT after session deletion | **PASS** | The held, unexpired token returned no protected credit-ledger rows after Auth deletion. |
| Credit ledger read/write | **PASS** | Authenticated insert and anonymous read were denied; an owner could read their own entry and another user saw none. No credit transactions were implemented or tested. |

The final integration harness run reported **15/15 test groups PASS**. It exercises only local URLs and removes the exact intentionally injected metadata rows it creates. Some synthetic history and earlier local test artifacts remain in the local database; it was not reset.

## Migration 006 details

The failure was caused by the migration 005 `listing photo owner or published read` policy querying private `public.profiles`. Anonymous Storage policy evaluation raised `permission denied for table profiles` before it could authorize a published image.

Migration 006 adds two boolean-only `SECURITY DEFINER` helpers with fixed `search_path = pg_catalog, public` and schema-qualified table/auth references:

- `current_user_has_active_profile()` exposes only whether the current caller has an active profile; it returns no profile fields and is used with the existing owner UID/path restrictions for uploads, owner reads, and deletions.
- `is_public_listing_photo(path)` returns true only when that exact path is associated with a non-null-attested image row whose listing status is `available`.

Default `PUBLIC` execute is revoked; only `anon` and `authenticated` receive execute permission. The bucket remains private. No raw profile grants, cross-user private reads, object update policy, or broad deletion policy were added.

## Project checks

- `pnpm lint` — **PASS**, no warnings.
- `pnpm typecheck` — **PASS**.
- `pnpm test` — **PASS**, 4 files / 11 tests.
- `pnpm build` — **PASS**, production build completed. A sandboxed attempt hit `EPERM` creating a generated `.next` route directory; the approved retry outside the restricted filesystem sandbox passed.

## Remaining risk

Photo attestation remains a user assertion; the database cannot verify that uploaded image content depicts the physical book. Human moderation or an evidence-review process is still needed for stronger authenticity guarantees.
