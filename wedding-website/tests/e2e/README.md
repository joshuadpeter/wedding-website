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

## Flows that write — `tests/e2e/flows/`

These run **only** against the disposable local Supabase stack:

```bash
npm run db:start        # starts local Postgres/Auth/Storage (needs Docker)
npm run test:e2e:local  # sets E2E_LOCAL_DB=1 and runs everything
npm run db:reset        # re-apply schema + seed from scratch
npm run db:stop
```

### Why this can't touch production

Next auto-loads `.env.local`, which holds the **production** credentials. So
`test:e2e:local` passes the local stack's credentials through Playwright's
`webServer.env`, and real environment variables beat `.env` files in Next.
On top of that:

- `testIgnore` keeps `flows/**` out of a plain `npm run test:e2e`, so the
  write specs simply don't exist unless you opt in (15 tests vs 21).
- `reuseExistingServer` is disabled in local-DB mode — an already-running dev
  server is almost certainly pointed at production.
- Each spec seeds the guest it needs and deletes it afterwards, so runs are
  order-independent and leave no residue.

The local stack applies `schema.sql` → `storage-setup.sql` → `seed.sql` (see
`supabase/config.toml`), keeping `schema.sql` the single source of truth rather
than duplicating DDL into `supabase/migrations/`. `verify.sql` passes 19/19
against it.

### Covered so far
Guest RSVP accept (persists status/count/timestamp), decline (cascades to party
members), the ceremony question's visibility rules, "reception only" being
recorded, and both expired-token branches.

### Also covered
Vendor RSVP (submitted values reach the DB, `rsvp_responded` set) and admin
guest **create → edit → delete** through the UI.

### Still to add
CSV import round-trip, and vendor RSVP reflected in the printed run-sheet.

## Why the security guards are NOT tested here

The RSVP action's access-control checks (IDOR scoping, party-size cap) live in
`tests/integration/rsvp-action.test.ts`, which calls the server action directly.

They can't be tested through the browser: **React serialises server-action
payloads from its own controlled state, not the DOM.** Editing a hidden input
in devtools changes what you see but never reaches the server — verified — so a
browser-based "attack" passes vacuously whether or not the guard exists. A real
attacker would craft the request, which is what the integration test does.

Those tests are mutation-checked: removing the `.eq('guest_id', guest.id)`
scoping makes the IDOR test fail, and restoring it makes it pass.

## Gotchas worth knowing

- **`/rsvp/<bad-token>` returns HTTP 200, not 404.** That's documented Next.js
  behaviour: the route is `force-dynamic`, so the response is streamed and the
  status has already been sent by the time `notFound()` runs. Next injects
  `<meta name="robots" content="noindex">` instead, which is what matters for
  SEO. `/vendor-rsvp` isn't streamed, so it still 404s.
- Streaming emits `<meta name="robots">` into **both** `<head>` and `<body>`,
  so locators for it need `.first()` to satisfy Playwright's strict mode.
- **An expired deadline behaves differently depending on prior response.** A
  guest who never responded gets a "Deadline Passed" screen with **no form at
  all** — they can't accept *or* decline. A guest who already responded can
  still open the form and switch to declined (accepting is disabled). Both
  branches are asserted.
- The radio `<input>`s are `display: none` — the `<label>` is the clickable
  control — and their text is admin-configurable, so specs target the stable
  ids (`label[for="attending-yes"]`).
- After submitting, wait for the confirmation heading before reading the
  database, or the assertion can outrun the server action.
- The dev server compiles routes on first hit — the first spec against a cold
  server is slow, which is why the webServer timeout is generous.
