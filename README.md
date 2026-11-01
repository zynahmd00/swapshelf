# SWAPSHELF Engineering Handoff v1.0

**Product:** SWAPSHELF
**Tagline:** Read more. Spend less. Pass it on.
**Launch market:** Dhaka, Bangladesh
**Platforms:** Responsive web first; React Native + Expo later
**Exchange modes:** Direct book swap and credit exchange
**Fulfilment:** Public, in-person handover only

## Included
- `docs/PRODUCT_AND_TECHNICAL_BRIEF.md` — scope, architecture, Dhaka launch strategy and acceptance principles.
- `docs/CODEX_START.md` — first implementation instructions for Codex.
- `docs/DEVELOPMENT_BACKLOG.md` — prioritized implementation backlog.
- `github-issues/` — issue-ready GitHub Markdown tickets.
- `supabase/migrations/001_initial_schema.sql` — initial PostgreSQL schema, constraints, indexes and updated-at triggers.
- `supabase/migrations/002_rls_policies.sql` — baseline row-level security policies.
- `supabase/migrations/003_credit_ledger.sql` — append-only ledger and safe credit-balance views.
- `supabase/migrations/004_security_remediation.sql` and `005_private_listing_storage.sql` — profile field allow-list, controlled listing publication, target snapshots, account anonymization and private listing photos.
- `supabase/config.toml` — local private photo bucket constraints.
- `docs/ENVIRONMENT.md` — local environment, migration and auth setup.
- `docs/DATABASE_SECURITY_TEST_PLAN.md` — RLS, storage, deletion and anonymization test plan.

## Local development

1. Install Node.js and pnpm, then run `pnpm install`.
2. Copy `.env.example` to `.env.local` and set the public Supabase URL and anon key.
3. Start with `pnpm dev`.
4. Link the Supabase CLI to a reviewed project and run `pnpm db:push` to apply migrations in numeric order.
5. Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` before review.

The foundation includes responsive public, authentication and dashboard shells. Book submission and discovery intentionally use honest empty states until the catalogue/listing vertical slice is implemented. See `docs/ENVIRONMENT.md` for security and auth callback configuration.

## Recommended stack
- Next.js App Router + TypeScript
- Supabase Auth + PostgreSQL + Storage + Realtime
- Tailwind CSS + shadcn/ui
- Zod for validation
- React Hook Form for forms
- Vitest for unit tests; Playwright for critical browser flows
- Vercel for web deployment

## Before running migrations
1. Create a Supabase project.
2. Review the SQL files.
3. Run migrations in numeric order using the Supabase CLI or SQL editor.
4. Configure storage buckets and policies separately before enabling uploads.
5. Configure environment variables using `.env.example` created by the implementation.
6. Never commit Supabase service-role keys.

## Dhaka launch principle
The product is available across Dhaka from launch, but discovery should be organized by user-selected areas and approximate location. Seed and recruit active listings in several clusters so the experience does not feel empty. Do not publish exact home addresses or users' precise coordinates.

## Important implementation note
The migrations provide a secure starting schema, not a complete production security review. Credit settlement must be implemented through server-controlled PostgreSQL transactions/RPCs, tested for concurrency and idempotency, and reviewed before real users receive credits.
