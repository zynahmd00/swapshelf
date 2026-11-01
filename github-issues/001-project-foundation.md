# [P0] Set up SWAPSHELF web foundation

## Goal
Create the Next.js + TypeScript foundation and connect Supabase securely.

## Scope
- Next.js App Router, TypeScript strict mode, Tailwind.
- ESLint and formatting.
- Supabase SSR browser/server clients.
- `.env.example` and safe environment handling.
- App shell and responsive navigation.
- CI: lint, typecheck, tests, build.

## Acceptance criteria
- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- Service-role key is server-only.
- No secrets committed.
- Public and protected route patterns documented.
