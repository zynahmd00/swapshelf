# Codex: First Implementation Instructions

You are implementing SWAPSHELF, a production-minded but MVP-scoped community book exchange web application.

## First task: inspect, plan, then implement the foundation
Do not generate the entire product in one pass. Work in small, reviewable increments.

### Step 1 — Repository setup
Create:
- Next.js App Router project
- TypeScript with strict mode
- Tailwind CSS
- ESLint
- `src/` directory
- `src/app`
- `src/components`
- `src/features`
- `src/lib`
- `src/types`
- `supabase/migrations`
- `tests/`

Use a clean feature-oriented structure. Do not add unnecessary packages.

### Step 2 — Environment
Create `.env.example` with:
- `NEXT_PUBLIC_SUPABASE_URL=`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=`
- `SUPABASE_SERVICE_ROLE_KEY=` (server-only; never expose to browser)
- `NEXT_PUBLIC_APP_URL=http://localhost:3000`

Add `.env*` to `.gitignore` except `.env.example`.

### Step 3 — Supabase integration
- Add typed browser and server Supabase clients.
- Use the current recommended `@supabase/ssr` pattern for Next.js.
- Do not use deprecated auth-helper packages.
- Never import service-role credentials into client components.
- Add a server-side auth guard for protected routes.
- Apply migrations in numeric order.

### Step 4 — First UI milestone
Build these responsive screens with realistic empty states:
1. Public landing page.
2. Sign-in and sign-up.
3. Authenticated dashboard.
4. Discover books page.
5. Add-book listing form.
6. My Library page.

Use the SWAPSHELF design direction from `docs/PRODUCT_AND_TECHNICAL_BRIEF.md`. Use accessible semantic HTML, responsive layouts and reusable components. Do not use fake claims such as live listing counts or fabricated user reviews.

### Step 5 — First vertical slice
Implement only this end-to-end slice:
1. User signs in.
2. User selects a Dhaka area.
3. User creates a book catalogue entry or selects an existing one.
4. User creates a listing with condition, exchange mode and at least one actual book photo.
5. Listing appears in Discover.
6. Another user can open the listing.

Do not implement credit settlement in this first slice.

### Step 6 — Validation and tests
- Validate all inputs with Zod on the server.
- Enforce ownership in database policies and server code.
- Add unit tests for validation and domain rules.
- Add Playwright tests for sign-up/sign-in, listing creation and discovery.
- Test unauthorized access to another user's private data.
- Test mobile and desktop layouts.

## Non-negotiable rules
- Never trust user IDs, owner IDs, credit balances or exchange status supplied by the browser.
- Never let clients update credit ledger entries.
- Never expose service-role keys.
- Never expose exact home addresses or precise coordinates.
- Do not use stock cover images as proof of a listed physical book.
- Do not implement payment, courier or cash-sale features in MVP.
- Do not mark an exchange complete after one confirmation.
- Do not award credits for listing a book.
- Use server-controlled database transactions for all exchange state changes.
- Make state transitions idempotent and concurrency-safe.
- Keep all business logic testable outside React components.

## Expected output
At the end of this first task, provide:
- Files created and changed.
- Commands to run locally.
- Environment variables needed.
- Migrations applied.
- Tests run and their results.
- Known gaps and next recommended GitHub issue.

Stop after the first vertical slice. Do not silently continue into the entire roadmap.
