# Database security test plan

`pnpm test` runs source-level regression checks for the security contracts in migrations 004-005. These checks do not execute PostgreSQL policies. Before applying the migrations to a shared or production project, run the following cases against a disposable Supabase local stack with two authenticated users (owner and unrelated user) and an anonymous client.

| Case | Expected result |
| --- | --- |
| Anonymous query of `profiles` | Permission denied; no raw profile fields returned. |
| Anonymous query of `public_profiles` | Only stable profile ID, display name, avatar URL, bio, and active selected-area name are returned. No username, phone verification, or timestamps. |
| User A reads own `profiles` row | Allowed; trusted fields are present for self-view only. |
| User A inserts own profile with `phone_verified = true` or `anonymized_at` set | Rejected by column grants and row check. |
| User A updates own display name/avatar/bio/area | Allowed while profile is active. |
| User A updates `phone_verified`, `username`, `id`, or `anonymized_at` | Rejected by column privileges. |
| User A updates User B’s profile | No row visible/updateable. |
| User A inserts a book with forged `created_by` | Column is not granted; default binds creator to `auth.uid()`. |
| User A updates/deletes any shared book row | Rejected by table privileges. |
| User A directly inserts a listing or changes `status` | Rejected by table privileges. Safe descriptive field updates on own listing remain allowed. |
| User B calls `publish_listing` with User A’s object path or forged profile | Rejected; owner path and active profile are checked. |
| Publish with missing object, wrong MIME, empty/oversize object, inactive area, or false attestation | Rejected atomically; no listing or image association remains. |
| Valid upload and publish | Listing and attested image row are inserted atomically; listing is visible to anonymous discovery. |
| Unrelated user reads owner’s unpublished image object | Denied. |
| Anonymous or authenticated user requests signed URL for an available listing image | Allowed only for an attested image associated with an available listing. Bucket itself remains private. |
| User B deletes/replaces User A’s object | Denied; object updates/upserts have no policy. |
| Owner deletes object attached to an available/reserved/exchanged listing | Denied. Owner may remove an unassociated object or one belonging only to archived/removed listings. |
| Delete the only report target row | FK becomes null, a target snapshot is retained, and the report remains valid. |
| Call `anonymize_profile` using an authenticated client | Denied; execute is service-role only. |
| POST account anonymization as User A | User A’s profile is anonymized first, listing history and photo evidence are retained under unowned private archive paths, participant IDs are copied to snapshots, orphan uploads are removed, and the Auth user/identities are deleted. |
| POST account anonymization for an Auth user without a profile row | No profile RPC is attempted; owned listing-photo objects are cleaned up and the Auth user is deleted. |
| Reuse an unexpired JWT after account deletion | Sensitive-table restrictive policies reject it because its `session_id` no longer exists in `auth.sessions`. |
| POST account anonymization unauthenticated or from a different Origin | Rejected. |

Use non-production test identities and synthetic photos for this plan. Do not use real personal data or production credentials in the test stack.

## Photo authenticity limitation

The database verifies that an authenticated owner uploaded a supported image object, that the object is within the configured size limit, and that the owner attested it depicts the physical book. SQL cannot determine whether the image actually depicts that book or is a stock image. Add human moderation/report handling or a future evidence-review workflow before making stronger authenticity claims.

## Orphan cleanup

Uploads happen before `publish_listing` so the database can validate an existing object and insert the listing plus image association in one transaction. A scheduled server-side cleanup job should delete unassociated objects older than a retention window. Do not grant broad client deletion to implement cleanup.
