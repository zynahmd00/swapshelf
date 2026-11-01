# Environment and local setup

Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable anon key. `NEXT_PUBLIC_APP_URL` should match the local or deployed origin.

| Variable | Exposure | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server | Public key; database access remains constrained by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Required by the account-anonymization route for the Auth Admin API and service-only profile RPC. Never prefix with `NEXT_PUBLIC_`, return it in responses, or import the admin client into client code. |
| `NEXT_PUBLIC_APP_URL` | Browser and server | Application origin used for auth callback links |

Install dependencies with `pnpm install`, install the Supabase CLI, start a local Supabase stack with `supabase start`, then run `pnpm dev`. The forward migrations are `001` through `005`; this change does not apply them. Review and test them against the local stack before any remote application. `pnpm db:push` targets the linked Supabase project, so confirm the project reference before running it. Generate types from a migrated local database with `pnpm exec supabase gen types typescript --local > src/types/database.ts`. Configure Supabase Auth email redirect URLs to include `/auth/callback` on each app origin.

Migration `005` configures a private `listing-photos` bucket (JPEG, PNG, WebP; maximum 8 MiB). Upload objects at `{auth.uid()}/{listing_uuid}/{random_uuid}.{extension}`, then call `publish_listing` with the uploaded path and physical-book-photo attestation. Use short-lived signed URLs for available listings; do not use public bucket URLs. Previously issued signed URLs remain usable until they expire. See [DATABASE_SECURITY_TEST_PLAN.md](DATABASE_SECURITY_TEST_PLAN.md) for the owner/unrelated/anonymous access matrix and the orphan cleanup requirement.

Migration `004` exposes public profiles through `public.public_profiles`; direct reads of `profiles` are limited to the owner. `POST /api/account/anonymize` archives available listings, anonymizes the profile, snapshots historical profile IDs, reassigns associated photo evidence to unowned private archive objects through the Storage API, removes orphan uploads, and then deletes the Auth user and identities. Restrictive RLS checks also reject an outstanding JWT after its Auth session row is removed. The route requires the server-only service-role key. Add any future user-owned buckets to this deletion cleanup before enabling uploads there.

Protected pages use `src/app/dashboard/layout.tsx` and verify the user with Supabase on the server. Middleware refreshes the session and redirects unauthenticated requests; server components and mutation handlers must still perform authorization checks themselves. Database ownership policies remain the final data-access boundary.
