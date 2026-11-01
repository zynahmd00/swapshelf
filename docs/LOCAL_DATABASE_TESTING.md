# Local Supabase database testing

## Environment audit (2026-11-01)

- Supabase CLI: not installed or on `PATH`.
- Docker / Podman / nerdctl: not installed or on `PATH`.
- WSL: command exists, but WSL is not installed.
- `psql`: not installed or on `PATH`.
- Node.js 24 and pnpm 11 are available.
- No Supabase/database environment variables are set in the current process. `.env.example` contains blank placeholders.
- `supabase/config.toml` has local project ID `swapshelf-local` and the private `listing-photos` bucket settings.
- No local Supabase services were started and migrations 001–005 were not applied.

## Requirements

Install Docker Desktop for Windows and start it. Install the Supabase CLI as a project development dependency with `pnpm add -D supabase`. These are machine/project setup changes and were not made during this audit. Supabase local development requires a CLI plus a Docker-compatible container runtime; CLI setup details are in the [official Supabase guide](https://supabase.com/docs/guides/local-development/cli/getting-started).

## Safe local runbook

Run these commands from the repository root after installing the prerequisites:

```powershell
pnpm exec supabase start
pnpm exec supabase status
pnpm exec supabase db reset
pnpm exec supabase db lint --local
pnpm exec supabase test db
pnpm exec supabase gen types typescript --local > src/types/database.ts
```

`db reset` destroys and rebuilds the **local** database from migrations; do not add `--linked`. Do not run `db push` for this milestone. The local stack should print its own API URL and keys. Use only those local values in `.env.local`, including the local service-role key for account-anonymization API tests, and never commit that file.

## Migration dependencies

- `pgcrypto` is explicitly enabled by migration 001 for UUID generation. PL/pgSQL and full-text search are PostgreSQL built-ins used by the migrations.
- Supabase Auth must provide `auth.users`, `auth.uid()`, `auth.jwt()`, `auth.sessions`, and the `anon`, `authenticated`, and `service_role` roles.
- Supabase Storage must provide `storage.buckets`, `storage.objects`, and `storage.foldername()` before migrations 004–005 execute.
- The migrations seed areas and categories only; they do not create book listings.

After reset, verify the structural state with queries against the local database:

```sql
select c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by c.relname;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

select table_schema, table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema in ('public', 'storage')
order by table_schema, table_name, grantee, privilege_type;
```

Run the user, storage, anonymization, and publication scenarios in [DATABASE_SECURITY_TEST_PLAN.md](DATABASE_SECURITY_TEST_PLAN.md) using three local identities and disposable images. Do not use real personal data. Record the resulting CLI output and SQL assertions before treating the migrations as integration-tested.
