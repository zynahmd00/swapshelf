# SWAPSHELF Development Roadmap

**Roadmap basis:** Official Product Blueprint v1.1  
**Progress reviewed:** 2026-11-02  
**Product tagline:** Read more. Spend less. Pass it on.

This roadmap records implementation progress based on the repository, migrations, and local security test report inspected on the date above. “Implemented” means code or schema is present; it does not imply hosted deployment or production readiness. No hosted production database was inspected for this roadmap.

## Status summary

- **Milestone 1 — Foundation:** Mostly complete. Core app, authentication, schema, RLS, private listing photo storage, and local security verification are present. CI and deployment readiness are not evidenced in the repository.
- **Milestone 2 — Marketplace:** In progress. Add a Book, basic discovery, Dashboard, and My Library are implemented. Book details, search, filters, and pagination remain.
- **Milestones 3–9:** Not started as complete product workflows. Some supporting tables and security policies already exist, but the user-facing features and business workflows are not implemented.

## Milestones

### 1. Foundation — mostly complete

**Blueprint scope:** Authentication, database, security, and initial application structure.

**Implemented:**

- Next.js App Router, TypeScript strict mode, Tailwind CSS, ESLint, and responsive application shell.
- Email/password sign-up and sign-in routes with authenticated dashboard protection.
- Supabase browser/server clients using `@supabase/ssr` and server-only service-role configuration.
- Migrations 001–006 for core schema, RLS, credit ledger structure, security remediation, private listing-photo storage, and storage read authorization.
- Local database security test report records 15/15 test groups passing, including ownership, storage, publication, anonymization, and ledger access checks.
- Vitest, lint, typecheck, and production-build commands are configured.

**Remaining:**

- CI pipeline is not present/evidenced.
- Hosted deployment and production operational readiness have not been established here.
- Playwright is named in the blueprint but is not installed or configured in the current package manifest.

### 2. Marketplace — in progress

**Blueprint scope:** Book creation, discovery, library, details, search, and filters.

**Implemented:**

- Add a Book form with required book details, Dhaka area, physical-photo upload, validation, upload feedback, and secure publication through `publish_listing`.
- Catalogue reuse/create flow, private storage, and owner-derived listing publication.
- Dashboard with owner-scoped listing counts and recent listings.
- My Library with authenticated-owner filtering.
- Discover Books query constrained to available listings with attested photos, respecting existing RLS.
- Listing cards display book metadata and signed photo URLs.

**Remaining:**

- Book detail page.
- Search by title and author.
- Filters for language, category, condition, exchange mode, and Dhaka area.
- Discovery pagination.
- UX for wider-area discovery when local supply is limited.
- Listing editing and restoration of eligible archived listings.

**Dependencies:** Build search, filtering, pagination, and detail views on the existing catalogue/listing relationships and public-photo visibility rule. Define listing restoration behavior before implementing a restore operation; current database/application workflow supports archive but not restore.

### 3. User experience — not started

**Blueprint scope:** Profiles, wishlist, and account settings.

**Existing support:** Profile and wishlist tables, relevant RLS/security architecture, public profile view with an explicit field allow-list, and account anonymization route exist.

**Remaining:**

- User-facing public profile page and profile editing/settings experience.
- Wishlist save/remove/list views and unavailable/archived state presentation.
- Matching availability notifications, where supported.
- Account settings and verification UX.

**Dependencies:** Define notification behavior and profile presentation; keep private/trusted fields server-controlled and preserve public-profile field restrictions.

### 4. Direct exchanges — not started

**Blueprint scope:** Requests, acceptance/rejection, messaging, public meeting arrangements, and dual completion confirmation.

**Existing support:** Exchange, conversation, and message tables; exchange status enum; RLS policies; and local authorization tests exist.

**Remaining:**

- Select an available book owned by the requester and create a direct exchange request.
- Accept/reject behavior and protection from simultaneous reservation/exchange.
- Exchange-specific messaging, available only after a request exists.
- Public meeting-place proposal and counterproposal UX.
- Independent completion confirmations from both participants.
- Cancellation, expiry, and dispute behavior.

**Dependencies:** Define temporary reservation duration and accepted-request cancellation rules. Implement state transitions as server-side transactional, idempotent operations. Completion must not occur after only one confirmation.

### 5. Trust and safety — not started

**Blueprint scope:** Email and phone verification, reviews, reporting, blocking, and moderation.

**Existing support:** Tables and policies for reviews, reports, blocks, and public profiles; snapshot and anonymization behavior; local security coverage for access restrictions.

**Remaining:**

- Phone verification provider and cost decision, then verification flow.
- Public star ratings and optional written reviews restricted to completed exchanges, with one review per participant per exchange.
- User/listing report submission and moderation queue.
- User blocking UX and enforcement across exchanges/messages.
- Review moderation and dispute procedures.

**Dependencies:** Reviews depend on a completed exchange and dual confirmation. Moderation operations depend on defined admin roles, permissions, and procedures.

### 6. Credit system — schema present; transaction workflows not started

**Blueprint scope:** Earning rules, balance, spending, immutable ledger, and transaction security.

**Existing support:** Credit ledger table, balance view, RLS restrictions, listing exchange modes, and a `credit_value` listing field exist. Credit transactions have not been implemented.

**Unresolved product/architecture mismatch:** The existing Add a Book flow and schema let an owner choose a per-listing `credit_value` (currently constrained to 1–20). Blueprint v1.1 describes a fixed credit reward for each eligible completed donation, with the reward amount unresolved, and allows spending credits to request a book. It does not approve the current per-listing pricing behavior. Do not extend or rely on per-listing credit pricing until this model is explicitly decided and reconciled with the blueprint.

**Remaining:**

- Decide the fixed credit reward per eligible donation and whether category affects it.
- Define what qualifies as an eligible donation in the exchange lifecycle.
- Design atomic reservation, release, award, and deduction operations.
- Prevent negative balances and duplicate credit processing; preserve an immutable audit ledger.
- Show balances and credit movements; support credit requests without an offered book.
- Define dispute behavior before settlement.

**Dependencies:** Credit awards and deductions occur only after both participants confirm completion. Finalize exchange confirmation and dispute rules first. Never accept client-supplied balances or implement purchases, withdrawals, or user-to-user transfers.

### 7. Administration — not started

**Blueprint scope:** Moderation dashboard and operational analytics.

**Existing support:** Report, audit-event, and moderation-related schema elements exist; no administration dashboard or operator workflow is present.

**Remaining:**

- Define admin permissions and moderation procedures.
- Build report/review moderation workflows and audit visibility.
- Establish operational analytics and escalation paths.

**Dependencies:** Approve admin roles, permitted actions, and dispute/review handling rules before granting moderation capabilities.

### 8. Public launch — not started

**Blueprint scope:** Testing, security review, deployment, and Dhaka beta.

**Existing support:** Local security test plan/report and project lint, typecheck, test, and build commands.

**Remaining:**

- Playwright end-to-end and responsive/accessibility coverage.
- Full milestone-level security review and regression testing.
- Production deployment and environment/secret configuration review.
- Backup and recovery, privacy policy, terms, and community guidelines.
- Genuine listing supply and closed Dhaka beta readiness/feedback process.

**Dependencies:** Complete core marketplace and exchange workflows, define credit/dispute rules, establish moderation operations, and complete security/privacy review before launch.

### 9. Expansion — future

**Blueprint scope:** Android, iOS, and additional cities.

**Existing support:** The web architecture and feature-oriented domain structure provide a base. Expo/React Native is a future option only; no mobile app is implemented.

**Remaining:** Mobile clients and additional-city expansion.

**Dependencies:** Public launch and Dhaka operational learning precede expansion. Preserve shared domain rules and server-side authorization across clients.

## Unresolved business rules

These items must receive explicit product decisions before their dependent behavior is implemented:

- Exact fixed credit reward per eligible donation.
- Whether book categories have different credit values.
- Definition of an eligible donation and its relationship to the exchange lifecycle.
- Disputes when only one participant confirms completion.
- Temporary reservation behavior and duration.
- Cancellation of accepted requests.
- Phone verification provider and cost.
- Review moderation and dispute handling.
- Admin permissions and moderation procedures.

## Cross-cutting implementation rules

- Keep the Blueprint v1.1 as the product source of truth; update this roadmap when progress changes.
- Do not introduce cash sales, courier delivery, cash withdrawals, purchased credits, or exact public home locations.
- Keep RLS enabled and enforce ownership with authenticated server sessions and database rules.
- Use server-side transactions and idempotency for exchange and ledger state transitions.
- Keep service-role credentials server-only.
- Do not use fabricated listings or stock imagery as evidence of physical books.
