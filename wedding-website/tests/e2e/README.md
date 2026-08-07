# End-to-end tests (Tier 2c)

Playwright specs that drive a real browser against a running app.

```bash
npm run test:e2e          # boots `npm run dev` itself and tests against it
npm run test:e2e:ui       # interactive runner
TEST_BASE_URL=https://your-site.vercel.app npm run test:e2e   # test a deployed site
```

Vitest ignores this folder (see `vitest.config.ts`) and Playwright only looks
here, so the two runners never try to execute each other's files.

First run on a new machine needs the browser binary:

```bash
npx playwright install chromium
```

## Current scope: read-only

Everything here is **safe to run against any environment, including
production** — no spec creates, edits, or deletes data.

| Spec | Covers |
|:-----|:-------|
| `public-pages.spec.ts` | Homepage renders (couple, countdown); event details are invite-only; login form; unknown RSVP/vendor tokens; public seat finder + `noindex` |
| `auth-and-security.spec.ts` | All `/admin/*` routes and `/seating-chart` redirect anonymous visitors to `/login`; admin APIs return 401; security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy); the vendor page doesn't bulk-load fonts |

## Not yet covered: flows that write

These need a **database that isn't production** — RSVP accept/decline, guest
CRUD, CSV import round-trip, vendor RSVP, and the IDOR / party-size-cap
security cases.

Preferred setup is a local Supabase stack (`supabase start`, needs Docker), so
CI can create it from scratch and nothing touches real guest data. When that
exists, these specs go in `tests/e2e/flows/` gated on an env var and skipping
cleanly when unset — the same pattern `tests/security` uses.

## Gotchas worth knowing

- **`/rsvp/<bad-token>` returns HTTP 200, not 404.** That's documented Next.js
  behaviour: the route is `force-dynamic`, so the response is streamed and the
  status has already been sent by the time `notFound()` runs. Next injects
  `<meta name="robots" content="noindex">` instead, which is what matters for
  SEO. `/vendor-rsvp` isn't streamed, so it still 404s.
- Streaming emits `<meta name="robots">` into **both** `<head>` and `<body>`,
  so locators for it need `.first()` to satisfy Playwright's strict mode.
- The dev server compiles routes on first hit — the first spec against a cold
  server is slow, which is why the webServer timeout is generous.
