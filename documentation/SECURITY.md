# Security Model

Security is a first-class concern for this project. This document describes how the
site protects guest and vendor data, and the hardening that has been applied.

## Principles

1. **Tokens are the credential for public flows.** Guest and vendor RSVP pages are
   unauthenticated but scoped by an unguessable `invite_token`
   (`crypto.randomUUID()`, 122 bits). Knowing the token is what grants access to that
   one record — nothing else.
2. **The service-role key never touches the browser.** `lib/supabase.ts` is
   `import 'server-only'` and reads a non-`NEXT_PUBLIC` env var. All privileged data
   access happens in server code (server actions / route handlers).
3. **Every admin mutation is individually authenticated.** Actions and admin API
   routes call `requireAuth()` (`lib/auth.ts`), not just the layout/middleware — so
   there is no action that relies solely on the page gate.
4. **Least privilege at the database.** Row Level Security is enabled on every table.
   `anon` can only `SELECT` visible `wedding_info`. Guest/vendor tables have **no**
   `anon` policy — they're reachable only via the service role in server code.

## Row Level Security — the rule that matters most

`schema.sql` defines, per table, exactly one `authenticated` (admin) policy plus one
public read policy on visible `wedding_info`. **Do not add `anon` policies to
`guests`, `guest_members`, or `vendors`.**

> **Real incident:** a deployment had picked up two out-of-band `anon` policies on
> `vendors` (`SELECT`/`UPDATE` with `USING (true)`), which would have exposed the
> entire vendor roster (contacts, phone, email, notes) and allowed anyone to overwrite
> any vendor row via the public REST API. The app was refactored so the vendor flow
> uses the service-role client, and those policies were dropped. Audit anytime with:
> ```sql
> select tablename, policyname, roles, cmd, qual
> from pg_policies
> where schemaname = 'public' and 'anon' = any(roles);
> ```
> The only row that should appear is `wedding_info / Public can read visible wedding_info`.

## What the hardening pass fixed

- **Vendor flow** routed through `supabaseAdmin` (token-scoped), matching the guest flow; `/api/vendor-runsheet` gated with `requireAuth()`; vendor writes verify the affected row.
- **Guest RSVP access control:** member updates scoped to the guest (`guest_id`) — closes an IDOR where a token holder could flip attendance on other parties' members; `party_size` enforced (no headcount inflation / unbounded inserts); `is_active` enforced on submit; free-text length caps.
- **Rate limiting:** per-IP limiter in `proxy.ts` on the public image/RSVP routes (best-effort, per-instance — see note below).
- **`/api/invite/test`** gated with `requireAuth()` (it's an admin preview tool).
- **Security headers** in `next.config.mjs`: Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS, and a restrictive `Permissions-Policy`.
- **Reduced data exposure:** public pages ship only the fields they render — internal columns (`tag`, `table_assignment`, `access_count`, dietary notes, vendor `notes`) stay server-side.
- **Upload hardening:** `/api/upload-photo` is auth-gated, size- and MIME-limited, and derives the storage key extension from the validated MIME type (not the user filename).
- **Sink validation:** admin-set URLs pass through `lib/safe-url.ts` (`https:`-only links; Google-Maps-only embed) before reaching `href`/`iframe`; CSS `url()` values are quote-escaped.

## Content-Security-Policy

Defined in `next.config.mjs`. It allows the app's real external surfaces only:
Supabase (storage images + API), Google Fonts (`fonts.googleapis.com` styles,
`fonts.gstatic.com` font files), and the Google Maps embed iframe. `frame-ancestors`
is `'none'` (anti-clickjacking) and `object-src` is `'none'`.

> **Gotcha for maintainers:** the CSP's `connect-src` allows only `'self'` and
> Supabase. Any client-side `fetch()` to a third party will be blocked. This bit the
> run-sheet PDF, which used to fetch its calligraphy font from Google — it now loads
> the self-hosted `public/fonts/GreatVibes-Regular.ttf` instead. Prefer self-hosting
> assets over widening the CSP.
>
> `script-src` includes `'unsafe-inline'`, which Next.js requires for hydration
> unless you adopt per-request nonces.
>
> **Decision (Aug 2026): staying with `'unsafe-inline'`.** A nonce limits the
> blast radius of HTML injection — but this app has no injection sink to exploit:
> no `dangerouslySetInnerHTML`, no user-supplied HTML rendered, and all output
> passes through React escaping or Satori text. Against that non-benefit, nonces
> require generating the CSP per request in `proxy.ts`, where a mistake blocks
> scripts and renders the site blank — a failure mode visible only in a browser
> console. `style-src` would still need `'unsafe-inline'` for React's inline
> styles regardless, so it would be a partial win at best.
>
> Revisit if the app ever renders untrusted HTML, or if a buyer's security review
> requires it.

## Rate limiting

`lib/rate-limit.ts` is an in-memory, per-instance sliding-window limiter applied in
`proxy.ts`. It mitigates bursts against the expensive image routes and RSVP endpoints,
but because serverless instances don't share state it is **not** a global quota. For a
hard limit, add a Vercel WAF / firewall rule in front.

## Operational checklist

- [ ] `SUPABASE_SERVICE_ROLE_KEY` is set only in server env (Vercel), never `NEXT_PUBLIC_*`.
- [ ] The `anon`-policy audit query above returns only the `wedding_info` read policy.
- [ ] `.env.local` is gitignored (it is) and no secrets are committed.
- [ ] Run `/security-review` (or a manual review) after changes to auth, tokens, or data access.
