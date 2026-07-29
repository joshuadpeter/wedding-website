# Tests

Layered automated suite (Vitest). See `plans/implementation_plan.md` → "Phase T" for the strategy.

## Run

```bash
npm test              # everything; DB/server-gated tests skip cleanly
npm run test:unit     # pure lib/ logic — no DB, always runs
npm run test:bootstrap
npm run test:security
npm run test:watch    # watch mode
```

## Layout

| Dir | Tier | Needs | Notes |
|:----|:-----|:------|:------|
| `unit/` | 2a — pure logic | nothing | timezone math (incl. DST), guest-name builder, safe-url, JSON parse, rate-limit, settings defaults |
| `bootstrap/seed-json` | 1 — setup | nothing | validates every JSON blob in `supabase/seed.sql` parses |
| `bootstrap/schema-health` | 1 — setup | `TEST_DATABASE_URL` | runs `supabase/verify.sql`; asserts all 13 checks PASS |
| `security/` | 2b — hardening guard | `TEST_BASE_URL` and/or Supabase anon vars | 401 on admin routes, security headers, anon cannot read `vendors` |

## Running the gated tiers

```bash
# Bootstrap schema health — point at a DEDICATED test Supabase project (never the live DB).
# TEST_DATABASE_URL is the direct Postgres connection string from Supabase → Database → Connection.
TEST_DATABASE_URL="postgresql://...:5432/postgres" npm run test:bootstrap

# Security — against a running app (npm run start / a preview deploy).
# Supabase anon vars enable the anon-cannot-read-vendors probe.
TEST_BASE_URL=http://localhost:3000 \
NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... \
  npm run test:security
```

> **Gotcha — the app URL var is `TEST_BASE_URL`, not `BASE_URL`.** Vite reserves
> `BASE_URL` (`import.meta.env.BASE_URL`) and statically rewrites `process.env.BASE_URL`
> to `"/"`, so a var literally named `BASE_URL` never reaches a Vitest test.
>
> Env gating is done at **runtime** (`ctx.skip()`), not `describe.skipIf`, because
> skipIf conditions are evaluated during collection, before per-run env is applied.

## CI

`.github/workflows/test.yml` runs lint + `npm test` + build on push/PR. The DB and
server tiers skip in CI; wire `TEST_DATABASE_URL` / a preview `TEST_BASE_URL` into the
workflow (as secrets) to enable them.

## Not yet built (see Phase T)

Feature E2E (Playwright) and post-deploy smoke — planned; they need a seeded test
deploy.
