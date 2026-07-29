# Wedding Website — Full Project Review & Security Hardening Plan

## Context

Full review of the wedding website (Next.js 16 + Supabase, Phases 1–7 complete, Phase 8 seating pending). The owner's priorities are **security** and **design**, and the strategic goal is to make the site **configurable enough to hand to another couple or sell as a product**. This review was produced by three parallel read-only audits (security, resellability, code quality) with the top-severity findings verified directly against the source.

Overall: this is a well-built project. Tokens are CSPRNG UUIDs, every admin action is individually auth-gated, the service-role key is `server-only` and never leaks, content is largely DB-driven, and no couple photos are committed. The issues below are concentrated in a few files and are fixable without rearchitecting.

**Selected workstream: Security Hardening (Section A → implementation at the bottom). Sections B–D are review findings retained as context and deferred.**

---

## A. Security (highest priority)

**The central issue — vendor flow uses the anon client against an admin-only table.**
The guest RSVP flow is the correct pattern: it uses `supabaseAdmin` (service role) server-side, validates the token, and the `guests` table has no anon grant/policy (so it's unreachable from the public REST API). The **vendor** flow does not follow this:
- `app/vendor-rsvp/[token]/page.tsx:38` and `app/vendor-rsvp/[token]/actions.ts:16` use `createClient()` (anon/session client, RLS-bound).
- `schema.sql:217-224` gives `vendors` **only** an `authenticated ... USING(true)` policy, grant to `authenticated, service_role` — **no anon policy or grant.**
- Therefore, per the committed schema, the public vendor RSVP is **either broken for anon visitors** (0 rows → notFound; update affects 0 rows but returns no error since only `error` is checked), **or** the live DB has an undocumented anon `USING(true)` policy added to make it "work" — which would expose the entire vendors table (PII: contact, phone, email, notes) to the public REST API.
- **`app/api/vendor-runsheet/route.tsx:12` has no `requireAuth()`** and uses the anon session client to `select('*')` all vendors. It currently works for admins only because their session cookie elevates the request to `authenticated`. But it relies **entirely** on RLS — the moment anyone adds an anon policy to `vendors` (to fix the flow the wrong way), this route becomes an unauthenticated full-vendor-PII dump.

**Fix (do first):** Route all vendor public reads/writes through `supabaseAdmin` server-side (mirroring the guest flow), add server-side token validation, add `requireAuth()` to `vendor-runsheet`, and confirm in the Supabase dashboard that `vendors` has **no** anon policy. Files: `app/vendor-rsvp/[token]/page.tsx`, `app/vendor-rsvp/[token]/actions.ts`, `app/api/vendor-runsheet/route.tsx`.

**Confirmed access-control bugs in guest RSVP** (`app/rsvp/[token]/actions.ts`, runs under service role = RLS bypassed):
- **IDOR (line 78):** `.update({is_attending}).eq('id', m.id)` — `m.id` is client-supplied with no `guest_id` scoping, so a token holder can flip attendance on **other** guests' members. Fix: add `.eq('guest_id', guest.id)`.
- **party_size not enforced (lines 68-70, 79-88):** `attendingCount = 1 + checkedCount` from client data, never capped at `guest.party_size`; the member loop inserts unlimited new rows. A single token can inflate the catering headcount and bulk-insert rows. Fix: cap `checkedCount + 1 <= party_size`, limit array length.
- **`is_active` not enforced on submit (line 31):** the page filters `is_active=true` but the submit lookup does not, so a deactivated guest with a saved URL can still submit. Fix: add `.eq('is_active', true)`.

**Other findings (medium → low):**
- No rate limiting on any public route; the invite image routes (`app/api/invite/[token]/p1|p2`, `test`) render 1080×1920+ PNGs via Satori + remote fetch + QR on every unauthenticated GET — a CPU/memory DoS vector. The provisioned `access_logs` table is never written to. Add IP throttling (Vercel firewall/middleware).
- `app/api/invite/test/route.tsx:17` is unauthenticated (preview/debug tool that renders the live template) — gate with `requireAuth()`.
- No security headers in `next.config.mjs` — add `headers()` with CSP, `X-Frame-Options`/`frame-ancestors` (there's an `<iframe>` in LandingClient), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- Internal fields serialized to client props on public pages: `app/rsvp/[token]/page.tsx:114` ships `tag`, `table_assignment`, `access_count`, `token_expires_at`, and member `dietary_restrictions` (schema documents this as admin-only) to the browser; vendor page ships internal `notes`. Select/pass only rendered fields.
- `app/api/upload-photo/route.ts:32` derives the storage key extension from the user-supplied filename (path-sep/`..` risk); type check trusts client MIME; `upsert:true`. Admin-only, low impact — whitelist ext from validated MIME, strip separators.
- Admin-set values flow into `iframe src`, `href`, and unquoted CSS `url()` without validation (stored-XSS-by-compromised-admin, low) — validate `venue_map_embed` host, restrict `paymentLink` to `https:`, quote the CSS `url()`.
- No length caps on free-text (`message`, vendor `notes`/`dietary`) written via service role — add server-side limits.

**Done well (verified):** every admin action calls `requireAuth()`; `upload-photo` has auth + 5MB + MIME allow-list; tokens are `crypto.randomUUID()`; service-role key is `server-only`; guest table has no anon access; no `dangerouslySetInnerHTML` (output goes through Satori text, not HTML); `.env.local` gitignored; no open redirects; external links use `rel="noopener noreferrer"`.

---

## B. Resellability / "hand to another couple" (deferred)

**Strengths:** Content is largely DB-driven via `wedding_info` (couple, dates, schedule, venue, gallery, gifting, RSVP copy, invite layers, vendor form all editable in admin). No couple photos in `/public` — all images uploaded at runtime to Supabase storage and swappable via admin. `.env.example` exists. The `vendors` table **is** in schema.sql (contrary to one agent's report).

**Gaps ranked by hand-off importance:**
1. **SEO/OG metadata hardcoded** — `app/layout.tsx:26-31` ships `"Joshua & Sasha — October 10, 2026"` in the tab title, description, and OpenGraph share cards. Needs `generateMetadata()` reading `wedding_info`. (S–M)
2. **Vendor run-sheet PDF hardcodes couple + date** — `app/api/vendor-runsheet/route.tsx:61-62,142` prints "Joshua & Sasha" on a real artifact handed to vendors; fetch `couple`/`wedding_date` in the route. (S)
3. **Timezone pinned to `-04:00`** — `app/LandingClient.tsx:131-142` hard-codes the countdown offset; wrong for any other locale (and even wrong half the year locally). Add a `timezone` setting. (M)
4. **README is create-next-app boilerplate**; no setup docs, no seed data/script; manual SQL run + manual admin-user creation. Biggest barrier to someone else deploying it. (M)
5. **Fallback defaults "Joshua"/"Sasha"/"October 10, 2026"** in ~8 files (LandingClient, rsvp/page, vendors/page, settings/page, invite/utils:237) — `utils.tsx:235-236` already uses neutral `'Partner 1/2'`; normalize the rest. (S)
6. **Site theme/fonts/favicon not configurable** (`layout.tsx`, `globals.css`) — every couple gets the same navy/Playfair look. Expose accent color + heading/body font as settings. (M–L)
7. Real venue names ("The Anchorage", "Hart's Cut, Chaguaramas") as example strings in `app/api/invite/shared.ts:205-206`. (XS)
8. Hardcoded English section labels + the "venue details will be updated soon" note in `LandingClient.tsx:472-475` (confusing once a venue is set) — make conditional/configurable. (S)
9. No admin setup wizard; `admin_users.role` (owner/planner) defined but unused; RLS grants all authenticated users full access (fine for single-admin, note for multi-planner). (S doc / L wizard)

---

## C. Code quality & architecture (deferred)

**Correctness / will-hurt-later:**
- Schema/type drift (`lib/database.types.ts` is hand-maintained): `guests.rsvp_deadline` in types but not DDL; `access_logs` schema uses `invite_token` while types say `guest_id`; `admin_users.role` in schema, absent in types. Switch to `supabase gen types`.
- **No secondary indexes** anywhere — add `guest_members(guest_id)` (joined on every RSVP/guest-list load), `guests(rsvp_status)`, `guests(is_active)`. Needed before Phase 8 seating queries.

**Maintainability:**
- Settings defaults triplicated (rsvp_content in 3 files; vendor-form in 2) and JSON-parse helpers duplicated → consolidate into a shared module.
- Inconsistent server-action error contract: most return `{error}`, but `deleteGuest`/`deleteVendor` throw.
- Oversized client components: `GuestManager.tsx` (1366 lines / 37 useState, with CSV+QR+ZIP+PDF inline), `SettingsForm.tsx` (1090 / 42 useState), `VendorManager.tsx` (869 / 24). Split by concern; group state.
- ~23 `any` at data boundaries; no runtime validation lib — client `membersData` and invite layer arrays are `JSON.parse`d without shape validation (adding zod would harden both).
- No root/public `error.tsx` (only admin); no vendor-rsvp loading state.

**Perf:** Google Fonts double-loaded (via `next/font` AND render-blocking CSS `@import` in 3 module.css files); `papaparse` statically imported in GuestManager (other heavy libs correctly dynamic); likely-unused deps `html2pdf.js`/`jimp`; committed junk (lighthouse-report .json/.html ~1MB, `.DS_Store`) should be gitignored.

**Testing/tooling:** No tests, no CI, no pre-commit hooks (lint is configured but unenforced).

---

## D. Phase 8 (Seating) readiness (deferred)

`guest_members` (schema.sql:153-190) is a solid per-person foundation (`is_attending`, `sort_order`, soft-delete), and `updateGuest` already reconciles member insert/update/delete. But `guests.table_assignment VARCHAR` is party-level only — insufficient for per-person seating. Phase 8 will need:
- A `tables` entity (`id`, `name/label`, `capacity`, optional `x/y/shape` for a visual chart).
- A seat-assignment link — the key design decision is **polymorphic** (`guest_id` OR `guest_member_id`) vs. adding `table_id`/`seat_number` columns to both `guests` and `guest_members`.
- Capacity/over-assignment validation in a new `app/admin/seating/actions.ts` following the existing `requireAuth()` + `revalidatePath` pattern.
- The missing indexes (above) landed first.
- For the venue QR "find my seat" flow: reuse the guest-token pattern (personal QR shows table) plus a new public search route; decide privacy model (full list vs. own-seat-only after search).

---

## SELECTED WORK: Security Hardening (do this now)

Ordered so the highest-risk, verified issues land first. Each step is independent and buildable.

**1. Fix the vendor flow (highest risk).**
- `app/vendor-rsvp/[token]/page.tsx` and `app/vendor-rsvp/[token]/actions.ts`: replace `createClient()` with `supabaseAdmin` (import from `lib/supabase.ts`), matching the guest flow. Validate the token server-side; in `submitVendorRSVP` check the update row count (currently only `error` is checked, so a 0-row update reports success).
- `app/api/vendor-runsheet/route.tsx:12`: add `await requireAuth()` at the top of `GET()` (import from `lib/auth.ts`), then use `supabaseAdmin` for the select.
- In the Supabase dashboard, confirm `vendors` has **no** anon policy/grant (committed schema.sql:217-224 is correct — verify live DB matches). After this, anon has zero direct access to `vendors`; the app reaches it only via service role behind server code.

**2. Fix guest RSVP access-control bugs** (`app/rsvp/[token]/actions.ts`, all under `supabaseAdmin`):
- Line ~78: add `.eq('guest_id', guest.id)` to the member update (IDOR fix).
- Lines ~68-88: cap `checkedCount + 1 <= guest.party_size`, reject/clamp otherwise; bound the members array length before the insert loop.
- Line ~31: add `.eq('is_active', true)` to the submit-path guest lookup.
- Add server-side length caps on `message` (and mirror on vendor `notes`/`dietary`).

**3. Rate limiting + gate the test route.**
- Add IP-based throttling to the unauthenticated image/runsheet routes (`app/api/invite/[token]/p1|p2`, `test`, `vendor-runsheet`). Simplest: Vercel firewall rules or a lightweight middleware limiter. (Optional: actually write to the provisioned `access_logs` table for abuse visibility.)
- `app/api/invite/test/route.tsx:17`: add `requireAuth()` (it's a preview/debug tool).

**4. Security headers.** Add a `headers()` block to `next.config.mjs` returning CSP, `X-Frame-Options`/`frame-ancestors` (account for the LandingClient `<iframe>`), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` for all routes.

**5. Trim client-serialized fields.**
- `app/rsvp/[token]/page.tsx:114`: stop passing `tag`, `table_assignment`, `access_count`, `token_expires_at`, and member `dietary_restrictions` to `RSVPClient` — select/pass only rendered fields.
- Vendor page: drop internal `notes` from the client payload.

**6. Lower-risk hardening.**
- `app/api/upload-photo/route.ts:32`: derive the file extension from the validated MIME type, strip path separators from any filename component.
- Validate admin-set values before they hit sinks: constrain `venue_map_embed` to the Google Maps embed host, restrict gifting `paymentLink` to `https:`, quote the CSS `url()` in `VendorRSVPClient`.

## Verification

- `npm run build && npm run lint` (read `node_modules/next/dist/docs/` first per AGENTS.md — this Next.js 16 has breaking changes).
- Run `/security-review`.
- Manually hit `/api/vendor-runsheet` and `/vendor-rsvp/[token]` in an anon/incognito session and confirm no vendor data returns.
- Attempt an RSVP submit with a foreign `member.id` (expect rejection) and with more attendees than `party_size` (expect the cap).
- Confirm response headers include the new security headers.
