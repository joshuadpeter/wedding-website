# Wedding Website — Task Tracker

## Phase 1: Foundation & Landing Page ✅

### Project Setup
- [x] Initialize Next.js 16 project
- [x] Install dependencies
- [x] Set up project structure
- [x] Configure environment variables template (Supabase)

### Design System
- [x] Create CSS design system (globals.css) with tokens, typography, animations
- [x] Set up Google Fonts (Playfair Display + Inter + Cormorant Garamond)
- [x] CSS cascade layers (reset, base, theme, components, utilities)
- [x] Glassmorphism component styles
- [x] Responsive clamp() typography scale
- [x] Micro-animation keyframes (fadeInUp, shimmer, float, pulse)

### Landing Page
- [x] Root layout with SEO meta tags (Open Graph, theme-color)
- [x] Hero section with couple names + animated ampersand
- [x] Countdown timer to October 10, 2026
- [x] "Our Story" section with photo placeholder + text
- [x] Event details cards (Ceremony, Cocktail Hour, Reception)
- [x] Schedule timeline with 6 events
- [x] Venue information section with map placeholder
- [x] Footer with couple names + date
- [x] Floating navigation sidebar
- [x] Responsive design across all breakpoints (desktop, tablet, mobile)
- [x] Scroll-reveal animations (IntersectionObserver)
- [x] Floating particle background effects
- [x] Reduced motion support (`prefers-reduced-motion`)
- [x] Focus-visible accessibility styles

## Phase 2: RSVP System & QR Codes ✅
- [x] Set up Supabase project (Schema SQL created)
- [x] Create database schema (guests, admin_users, access_logs, wedding_info)
- [x] RSVP dynamic route `/rsvp/[token]`
- [x] RSVP API endpoints (using Next.js Server Actions)
- [x] Token generation (UUID, generated on guest add/import)
- [x] "Invitation Not Found" page (route-segment `not-found.tsx`)

## Phase 2.5: TypeScript Conversion ✅
- [x] Install TS dependencies
- [x] Create Supabase database types
- [x] Convert lib/ and app/ files to .ts / .tsx
- [x] Verify build

## Phase 3: Admin Dashboard ✅
- [x] Set up Supabase SSR Auth & Middleware
- [x] Admin login page (`/login`)
- [x] Protected admin layout (`/admin/layout.tsx`)
- [x] Dashboard overview (Metrics)
- [x] Guest management (List, Add, Delete)
- [x] QR code generation & view (dynamic import for SSR safety)

## Phase 4: Advanced Features ✅
- [x] Install `papaparse`
- [x] Build CSV Import with auto token generation
- [x] Build CSV Export (using Papa.unparse)
- [x] Build Admin Settings page for dynamic content
- [x] Refactor Landing Page to fetch dynamic content
- [x] RSVP confirmation view uses dynamic wedding info (ceremonyTime, venueName)

## Phase 4.5: Code Quality & Security Audit ✅
- [x] Add `server-only` guard to `supabaseAdmin` (DEFECT-001)
- [x] Revoke `anon` write access, add read-only RLS policy (DEFECT-002)
- [x] Add `requireAuth()` to all admin server actions (DEFECT-003)
- [x] Atomic `access_count` increment via Postgres RPC (DEFECT-004)
- [x] Add `wedding_info` TypeScript types (DEFECT-005)
- [x] Remove `as any` type assertions (DEFECT-006)
- [x] Add `rsvp_status` CHECK constraint (DEFECT-007)
- [x] Dynamic RSVP confirmation data (DEFECT-008)
- [x] Remove debug `alert()` (DEFECT-009)
- [x] Single `upsert()` for settings save (DEFECT-010)
- [x] CSV export with Papa.unparse + URL revoke (DEFECT-011/012)
- [x] Route-segment `not-found.tsx` for RSVP (DEFECT-013)
- [x] Document both Supabase client patterns (DEFECT-014)
- [x] Fix `useRevealOnScroll` deps (DEFECT-015)
- [x] Move inline styles to CSS modules (DEFECT-016)
- [x] Dashboard colors in CSS classes (DEFECT-017)
- [x] Delete redundant `jsconfig.json` (DEFECT-018)
- [x] Add `loading.tsx` and `error.tsx` (DEFECT-019)
- [x] Delete stale root `package-lock.json` (DEFECT-020)

## Phase 5: Polish & Performance ✅
- [x] Mobile token persistence (`force-dynamic` on landing page)
- [x] Fix guest data loading on mobile (switched to `supabaseAdmin` for token lookup)
- [x] Mobile nav bar visibility (font size + transparency)
- [x] Photo Gallery with lightbox viewer
- [x] Interactive Venue Map (Google Maps embed)
- [x] Guest Editing from admin panel
- [x] Image gallery on landing page
- [x] Lighthouse Audit #1 — Accessibility 100, Best Practices 100, SEO 100, Performance 79→90+
- [x] Convert images to `next/image` for WebP optimisation
- [x] Configure `next.config.mjs` remote patterns for Supabase
- [x] Custom favicon (J&S monogram with transparent background)
- [x] Deploy to Vercel

## Phase 6: Settings UX & Invite Editor v2 ✅

> Convert sidebar to dropdown and rebuild editor with dynamic, type-based text layers

### 6A. Settings Dropdown ✅
- [x] Convert `SettingsForm` layout from sidebar to top dropdown selector
- [x] Update `settings.module.css` for full-width content area

### 6B. Dynamic Layer System Data Model ✅
- [x] Define `TextLayer` and `LayerType` interfaces
- [x] Export `DEFAULT_P1_LAYERS` and `DEFAULT_P2_LAYERS` in `utils.ts`
- [x] Build `resolveLayerContent` helper for auto-populating types (venue, names, etc.)

### 6C. Invite Editor v2 UI ✅
- [x] Rebuild `InviteEditor` to manage `TextLayer[]` state
- [x] Build expandable accordion row for each layer
- [x] Add layer reordering (↑/↓) and deletion (✕)
- [x] Add "Add Layer" functionality
- [x] Implement Type dropdown with conditional text input

### 6D. API Generation Updates ✅
- [x] Refactor `/p1/route.tsx` to `.map()` over `p1Layers` and render dynamically
- [x] Refactor `/p2/route.tsx` to `.map()` over `p2Layers` (with QR code handling)
- [x] Update `test/route.tsx` to accept layer arrays from query/body
- [x] Ensure `actions.ts` saves the full layer array to Supabase

### 6E. Free-Form X/Y Positioning ✅
- [x] Add `x` and `y` fields to `TextLayer` interface (0–1 fractions of width/height)
- [x] Replace `marginTop` flow layout with absolute positioning in `renderLayerJsx`
- [x] Update all route files (p1, p2, test) to remove flex-column wrapper
- [x] Add Position X / Position Y controls in InviteEditor
- [x] Update preview overlay to use absolute positioning
- [x] Calibrate default layer positions to match existing stacked layout

### 6F. Date Format, Gifting Preview & Sticky Preview ✅
- [x] Add `DateFormat` type and `dateFormat` field to `TextLayer` interface
- [x] Build `formatDateDisplay` helper with 5 format options (default, MDY, DMY, short, long)
- [x] Export `DATE_FORMAT_OPTIONS` array for dropdown UI
- [x] Wire `resolveLayerContent` and `resolveLayerPreview` to use `dateFormat`
- [x] Add Date Format dropdown to InviteEditor (only for `wedding_date` / `rsvp_deadline` types)
- [x] Fix gifting preview to render heading + message lines + payment details (not just label)
- [x] Pass `giftingPaymentLink` from SettingsForm to InviteEditor
- [x] Make preview image sticky so it follows scroll when editing layers below
- [x] Re-export `formatDateDisplay`, `DATE_FORMAT_OPTIONS`, `DateFormat` from `utils.tsx`

### 6G. Countdown Timer & Celebration Effects ✅
- [x] Fix countdown timezone mismatch (localhost vs Vercel) — pin to explicit EDT offset (`-04:00`)
- [x] Add divider style selector to invite editor (solid, dashed, dotted, double, ornamental SVGs)
- [x] Update app icon (`app/icon.png`) — white background with rounded edges
- [x] Add firework ember celebration when countdown reaches zero
  - 3 staggered burst centers (center, left, right) with ~95 glowing sparks
  - Gold/amber/orange embers pop outward then slowly drift down (~5s animation)
  - Box-shadow glow effect that fades as embers cool
  - Pulsing "Today is the day! 🎉" text with `celebratePulse` animation

## Phase 7: Vendor Management ✅

> Dedicated portal for tracking vendors, staff headcounts, and day-of logistics

### Database ✅
- [x] Create `vendors` table in Supabase (id, invite_token, company_name, contact_name, role, email, phone, staff_attending, meals_needed, dietary_restrictions, arrival_time, notes, rsvp_responded)
- [x] Add RLS policies for vendor table

### Admin Portal (`/admin/vendors`) ✅
- [x] Vendor list — add, edit, delete, categorize by role (Photographer, Videographer, Caterer, Band/DJ, Florist, Coordinator, Decorator, Baker, Transport, Bartender, Other)
- [x] Stats bar — total vendors, staff on-site, vendor meals, response rate
- [x] Per-vendor field visibility toggles (staff attending, meals, dietary, arrival, phone, email)
- [x] Generate vendor RSVP links with copy-to-clipboard
- [x] Expandable row details with edit/delete
- [x] Run-sheet PDF generation (client-side via `pdf-lib` + `@pdf-lib/fontkit`)
  - [x] Calligraphy letterhead with Great Vibes font (dynamic couple names + date from settings)
  - [x] Summary cards, meals callout, vendor cards grouped by role
  - [x] Page numbers and footers on every page
  - [x] WinAnsi-safe text encoding

### Vendor RSVP Flow ✅
- [x] `/vendor-rsvp/[token]` route — vendor-specific centered form
- [x] Vendor confirms: staff count, meals needed, dietary restrictions, arrival time, notes
- [x] Real-time updates back to admin portal
- [x] Thank you page with "Update My Details" button to re-edit

### Vendor Form Settings (Admin) ✅
- [x] Customisable design: background image, card background (color picker), card radius, accent color
- [x] Typography: heading/body font (14 fonts available), heading/body font sizes
- [x] Typography: heading/body colors with color pickers
- [x] Content: heading, subheading, submit button label, thank you title/body
- [x] Default form field toggles
- [x] Live preview panel showing all changes in real time
- [x] Google Fonts import for vendor RSVP page (Great Vibes, Lora, Montserrat, Raleway, Lato, Merriweather, Dancing Script, Josefin Sans, Libre Baskerville)

## Phase 7.5: Security Hardening, Configurability & Resale Readiness ✅

> Post-review cross-cutting pass — secure the app, make it fully configurable, and de-brand it for hand-off/resale. Full write-up in `plans/security_hardening_plan.md`.

### Full Project Review ✅
- [x] Three parallel read-only audits — security, code-quality/architecture, resale readiness
- [x] Verify top-severity findings against source before acting

### Security Hardening ✅
- [x] Vendor flow → `supabaseAdmin` (token-scoped), matching the guest flow _(fixes anon-client-vs-RLS mismatch)_
- [x] Drop two rogue `anon USING (true)` policies on `vendors` in the live DB _(they exposed the full roster)_
- [x] `requireAuth()` on `/api/vendor-runsheet` and `/api/invite/test`
- [x] Vendor update verifies affected row count
- [x] Guest RSVP: scope member updates to `guest_id` _(IDOR fix)_
- [x] Guest RSVP: enforce `party_size`, enforce `is_active` on submit, cap free-text lengths
- [x] Per-IP rate limiting (`lib/rate-limit.ts` in `proxy.ts`) on public image/RSVP routes
- [x] Security headers in `next.config.mjs` (CSP, X-Frame-Options, nosniff, HSTS, Referrer-Policy, Permissions-Policy)
- [x] Serialize only rendered fields to public pages _(hide internal columns)_
- [x] Upload extension from validated MIME; `lib/safe-url.ts` link/embed sanitizers; quoted CSS `url()`
- [x] Verified with `npm run build`, `npm run lint`, `/security-review`, and live anon smoke tests (401s)

### Configurable Countdown Time Zone ✅
- [x] `wedding_timezone` setting + IANA dropdown (`lib/timezones.ts`) in Homepage settings
- [x] DST-safe target-instant computation via `Intl` in `LandingClient` _(replaces hardcoded `-04:00`)_
- [x] Style the timezone `<select>` to match the rest of the form

### Quality Cleanups ✅
- [x] DB indexes: `guest_members(guest_id)`, `guests(rsvp_status)`, `guests(is_active)`
- [x] Single source of truth for section defaults (`lib/settings-defaults.ts`) + one parse helper (`lib/wedding-info.ts`)
- [x] `papaparse` → dynamic import; remove unused `html2pdf.js` + `jimp`
- [x] Add public `app/error.tsx` boundary
- [x] Unify server-action error contract (`deleteGuest`/`deleteVendor` now return `{ error }` like the others) — _done_
- [x] Fix `database.types.ts` drift vs. `schema.sql` — _done (see Tech-Debt Follow-ups)_
- [x] Split `GuestManager` — 1584 → **999 LOC**, 40 → 21 `useState`, across three phases (components, logic → `lib/`, hooks). _`SettingsForm`/`VendorManager` moved to the resale backlog; nonce-based CSP decided against._

### De-brand for Resale + Docs ✅
- [x] `generateMetadata()` builds SEO/OG from settings (`lib/wedding-meta.ts`); same for invite-not-found + vendor run-sheet PDF
- [x] Fix hardcoded date on the RSVP confirmation screen _(now reads the setting)_
- [x] Neutralize all Joshua/Sasha/date/venue fallbacks + editor example strings
- [x] Fix run-sheet calligraphy font (CSP blocked the Google fetch → self-host `public/fonts/GreatVibes-Regular.ttf`)
- [x] `documentation/` folder: SETUP, ARCHITECTURE, CONFIGURATION, SECURITY, REBRANDING + index; replace boilerplate app README
- [x] `supabase/seed.sql` for fresh installs (`ON CONFLICT DO NOTHING` — never overwrites live data)

## Phase 8: Seating Chart & Venue Entry ✅

> Table management for admins, and seamless seat finding for guests at the venue.
> **Design decisions:** per-person assignments (primary guest + each party member); venue QR shows the **full** seating list.

### Schema ✅
- [x] `seating_tables` (name, capacity, sort_order) + `seat_assignments` (polymorphic `guest_id` | `guest_member_id`, `one_assignee` CHECK, partial-unique so each person is seated once, `ON DELETE CASCADE`)
- [x] RLS: authenticated-only; **no anon** (public finder reads via service role); grants to authenticated + service_role
- [x] Types added to `lib/database.types.ts`; idempotent migration in `schema.sql` §12 (+ `verify.sql` still covers grants)

### Admin: Table Management (`/admin/seating`) ✅
- [x] **Drag-and-drop board redesign** (replaced the add-table-then-dropdown flow): full-picture layout — a "To be seated" pool (grouped + color-coded by party) beside a grid of table cards
- [x] Drag an individual **or** a whole party header; drag between tables; drag back to the pool to unseat; tap-a-guest-then-a-table fallback for phones
- [x] **Capacity enforced** client-side (drops on a full table are refused with a flash) **and** server-side in `assignSeat`; optimistic with revert-on-error
- [x] Party **color-coding** surfaces split parties at a glance
- [x] Table CRUD moved into a collapsible **"Manage tables"** panel (create/rename/delete + capacity, live occupancy)
- [x] **Reorder table cards** on the board via a header drag-handle (persists `sort_order`; optimistic, revert-on-error; separate drag mode so it never clashes with seating a guest)
- [x] **RSVP status flags** — board now loads all active guests (not just attending) and tags each person's effective status (member inherits the primary's decline/pending). Pending → `no RSVP`, declined/not-attending → `not attending`; **seated-but-not-attending** people flagged on the seat, on the table (`⚠ n`), and in a toolbar warning — so nobody is accidentally seated who won't attend
- [x] **Multi-select status filters** under "To be seated" — chips for Attending / No RSVP / Not attending (each with a live unseated count); any combination can be on, default Attending + No RSVP (declined off)
- [x] Sidebar "Seating" link; de-branded the sidebar monogram (couple initials from settings, falls back to "Admin")
- [x] Export seating chart as **CSV** (client-side; includes unassigned); "Venue QR" button (dynamic `qrcode`, print/download modal)
- [x] **Printable traditional seating chart** — `/seating-chart` (admin-only, own auth check + chrome-free layout): couple names/date header, tables in an elegant serif grid, `break-inside: avoid` per table, `window.print()` → Save as PDF; linked from the board toolbar
- [x] 💡 Design planned via an interactive HTML **mockup** before coding (drag-drop validated with real sample data)

### Admin: Seating in Guest Management ✅ (Note 1)
- [x] Each guest row shows a **🪑 table summary** (single table, or `Table 3, 4` when a party is split)
- [x] Guest **edit modal** has a Seating section — a table dropdown per person (primary + saved members), capacity-aware, **saves immediately** via the shared `assignSeat`/`unassignSeat` actions (optimistic)
- [x] CSV **export** gains a `Table` column; CSV **import** gains a `table` column — seats the whole party at that table, **auto-creating** the table by name if new (capacity not enforced on import; fine-tune on the board)

### Guest: Global Seat Finder (Venue QR) ✅
- [x] New mobile-first route (`/seating`) — server-rendered via **service role** (no anon DB access); `force-dynamic`
- [x] "Global Venue QR Code" generated from the admin Seating page (downloadable PNG for the entrance sign)
- [x] Full seating directory grouped by table + instant client-side name search (shows matched person → table)
- [x] `noindex, nofollow` via route `metadata.robots` (full guest names are public by the chosen model)
- [x] Only names + table exposed — never email/phone/dietary/notes; empty state when seating not yet arranged

### Guest: Individual Seat Finder (Personal QR) ✅
- [x] Guest sees **their own table(s)** on the RSVP confirmation + already-responded screens (single "Your Table" when the party shares one, else a per-person list); only attending people shown
- [x] Admin **visibility toggle** on the seating board (`seating_visible` setting) — seats stay hidden from guests until the chart is finalised; optimistic, persisted, revalidates the RSVP pages

## Phase T: Automated Testing Suite ✅ (unit + bootstrap + security + E2E; CI wiring pending)

> Cross-cutting. Two tiers: **Bootstrap** (fresh-deploy correctness — wraps `seed.sql`/`verify.sql`) and **Live/Feature** (running-site behavior). Full spec in `implementation_plan.md` → "Phase T"; how-to in `wedding-website/tests/README.md`.

### Tooling & CI
- [x] Add **Vitest** (unit/integration) + config with `@` alias + `pg` for DB tests
- [x] Add **Playwright** (E2E) — `playwright.config.ts`, `tests/e2e/`, scripts `test:e2e` / `test:e2e:ui` / `test:e2e:local`; vitest excludes `tests/e2e`
- [x] `package.json` scripts: `test`, `test:watch`, `test:unit`, `test:bootstrap`, `test:security`
- [x] Node harness runs `verify.sql` (via `pg`) and `seed.sql` and asserts results
- [x] GitHub Actions: lint + `npm test` + build on push/PR (`.github/workflows/test.yml`)
- [x] Disposable test database — **local Supabase stack via Docker** (`npm run db:start`), applying `schema.sql` → `storage-setup.sql` → `seed.sql`; `verify.sql` passes 19/19. Chosen over a 2nd cloud project (no idle-pausing, CI can build it from scratch)
- [x] _Refactor for testability:_ extracted `zonedWallClockToUtc` → `lib/timezones.ts` and `buildGuestNameString` → `lib/guest-name.ts` (pure, re-exported)

### Tier 1 — Bootstrap / Setup
- [x] Schema health: `tests/bootstrap/schema-health` runs `supabase/verify.sql`, asserts all **19** PASS (gated on `TEST_DATABASE_URL`)
- [x] Seed integrity: `tests/bootstrap/seed-json` asserts every `seed.sql` JSON blob parses + ON CONFLICT present (DB-free)
- [ ] Idempotency: run index block + `seed.sql` twice; assert no errors / no duplicates
- [ ] Env presence: 4 required vars set; service-role key not `NEXT_PUBLIC_*`
- [x] Storage: `wedding-photos` bucket exists + public _(verify.sql check #13, green on the local stack)_

### Tier 2a — Unit (pure logic) ✅ (46 tests green)
- [x] `zonedWallClockToUtc` (incl. a DST case)
- [x] `buildGuestNameString` (solo / 2 / 3+ / only-primary / blank — "main & second +N" format)
- [x] `lib/safe-url` (https pass; javascript/http/malformed reject; map host allowlist)
- [x] `parseJsonSection` (merge over defaults; fallback on invalid; no mutation)
- [x] `lib/rate-limit` (limit after N; distinct keys; clientIp parsing)
- [x] `lib/settings-defaults` (keys match consumers — 18 RSVP keys)
- [x] `lib/seating-status` (guest status mapping; member inherits the primary's decline/pending)

### Tier 2b — Security (Phase 7.5 regression guard) — ✅ verified green vs live server
- [x] Anon `GET /api/vendor-runsheet` + `/api/invite/test` → 401 (gated on `TEST_BASE_URL`)
- [x] Anon REST read of `vendors` → 0 rows / permission denied
- [x] Security headers present (CSP, X-Frame-Options, HSTS, nosniff, Referrer-Policy)
- [x] RSVP with foreign `member.id` → rejected (IDOR) — `tests/integration/rsvp-action.test.ts`, **mutation-checked** (removing the `guest_id` scoping makes it fail)
- [x] RSVP exceeding `party_size` → capped at `party_size`, and member rows bounded by the free allowance across repeat submissions

### Tier 2c — Feature E2E (Playwright) ✅ (31 tests)
- [x] Guest RSVP accept/decline → confirmation + persisted status, count and timestamp; decline cascades to party members
- [x] Expired token: **both** branches asserted — a never-responded guest now gets a decline option (was stuck at pending); an already-responded guest can switch to declined but not re-accept
- [x] Vendor RSVP submit → values persisted (`staff_attending`, `meals_needed`, `arrival_time`, `rsvp_responded`) _(run-sheet render still to assert)_
- [x] Admin: login + guest **create → edit → delete** through the UI _(CSV round-trip and settings persistence still to add)_
- [ ] Invite image routes return valid images

### Tier 2d — Post-deploy smoke 🔲
- [x] `/`, `/login`, `/seating`, unknown RSVP/vendor tokens all render as expected (read-only E2E, safe against any environment)
- [x] Security headers asserted through a real browser (CSP, X-Frame-Options, nosniff, Referrer/Permissions policy) + every `/admin/*` route and `/seating-chart` redirect anonymous visitors
- [ ] (Optional) Lighthouse CI budget → ties into Phase 10
- [x] Run E2E in CI — the workflow starts a local Supabase stack (`supabase start`) and runs the full suite, so no secrets or shared test project are needed

> 💡 **Learning note — the `BASE_URL` trap:** the app-URL env var is `TEST_BASE_URL`, not `BASE_URL`. Vite reserves `BASE_URL` (`import.meta.env.BASE_URL`) and statically rewrites `process.env.BASE_URL` to `"/"`, so a var named `BASE_URL` silently never reaches a Vitest test. Also: env-gate at **runtime** (`ctx.skip()`), not `describe.skipIf` — skipIf is evaluated at collection time, before per-run env is applied.

## Phase 9: Ceremony Attendance & Gallery ✅

> Two guest-facing refinements shipped after Phase 8.

### Ceremony Attendance ✅
> Ceremony-invited guests can opt to attend the reception only, with a ceremony headcount for catering/seating.
- [x] Schema: `guests.attending_ceremony BOOLEAN` (§13, idempotent) — `NULL` = not asked/legacy (counted as attending), `TRUE` = ceremony, `FALSE` = reception only. `verify.sql` check #7 now expects 5 columns; types updated
- [x] RSVP form: **"Will you be attending the ceremony?"** — shown only to guests who are **attending** *and* **ceremony-invited**; defaults to yes. Whole-party decision (one answer per invite)
- [x] Question, hint, and both option labels editable in **Settings → RSVP Page**
- [x] **Ceremony headcount** stat on the dashboard + guest management (attending heads of ceremony-invited parties that didn't opt out)
- [x] Guest list Ceremony column shows **"Reception only"**; admin override checkbox in the guest edit modal
- [x] RSVP page polish: tighter heading/text/button spacing, smaller compact ceremony buttons, and unified button typography (body font, `--text-sm`, weight 500 across all buttons)

### Gallery Carousel ✅
- [x] Gallery → **expanding-strip carousel** (`app/components/GalleryCarousel.tsx`): equal-width photos in one row; hovering expands one to its measured natural aspect ratio (uncropped) and pushes the rest aside; click opens the lightbox; touch screens get a scroll-snap fallback. Replaced the masonry grid
- [x] Gallery **hard cap of 20 photos** (`GALLERY_MAX`) with a live `N / 20` count, recommended-count note, and Add tile hidden at the cap
- [x] 💡 Designed via an interactive mockup + localhost iteration before shipping (hover-expand behaviour and uncropped sizing were both refined from feedback)

## Phase 10: v1 Launch (Pre-Invite) 🔲

> Everything here is **verification against the live site**, not new work. The
> automated suite (108 unit/integration + 38 E2E) covers behaviour, but several
> features shipped in quick succession and have never been exercised on the real
> deployment.

### Blocking — do before generating any printed invite
- [x] **Custom domain connected** (Aug 2026) — `sashwedsjosh.wedding`, registered
      at Namecheap, DNS pointed at Vercel, certificate issued. **`www` is the
      primary**; the apex 308-redirects to it, so the canonical origin is
      `https://www.sashwedsjosh.wedding` and that is what `NEXT_PUBLIC_SITE_URL`
      is set to. Verified live: HSTS, full CSP, `X-Frame-Options`, nosniff,
      Referrer- and Permissions-Policy all present on the new host.
      The invite QR bakes in the domain it was generated from (see Scope
      decisions), so generate invites while browsing **www**.
- [x] **Test invite scanned** (Aug 2026) — generated from the live `www` host
      and scanned with a real phone; it opens that guest's RSVP page.
      **Nothing further blocks printing.**

- [x] **Site-wide `noindex, nofollow`** (Aug 2026) — added once the real domain
      went live. Previously only `/seating` and `/seating-chart` declared it, so
      the homepage was indexable and its title and description named both people
      and the wedding date. Harmless on `*.vercel.app`; not on a real `.wedding`
      domain, where searching either name would have surfaced it.
      `app/robots.ts` deliberately **allows** crawling: `Disallow: /` would stop
      crawlers fetching the page at all, so they'd never read the noindex, and
      it would also strip link previews in group chats.

### Live smoke test — recently shipped, never verified in production
- [ ] **Bulk invite export** (ZIP + PDF) completes for a realistic guest count.
      Rate limiting went live recently and briefly broke this; admins are now
      exempt, but it's worth one real run.
- [ ] **Guest recognition**: open a guest's `?t=` link — the token should vanish
      from the address bar, and the site still recognise them on a later visit.
- [ ] **Declined guest**: after declining, the event/schedule/venue sections
      should disappear while the public page still works.
- [ ] **Add to Calendar** on a phone — opens Google Calendar with the right date.
- [ ] Normal browsing doesn't trip the rate limits.
- [ ] **Seating**: assign a few guests, print the chart, scan the venue QR.

### Quality pass
- [ ] **Cross-browser** — Safari and Firefox (E2E only runs Chromium)
- [x] **Lighthouse Audit #2** (Aug 2026, production build) —
      **Accessibility 100 · Best Practices 100 · SEO 100 · Performance 79.**
      FCP 0.9s, TBT 0ms, CLS 0, Speed Index 1.0s all score 100; the only weak
      metric is **LCP 5.9s**, and the LCP element is the hero *text*, not an
      image. Cause: `.heroContent > *` starts at `opacity: 0` and only fades in
      once JS hydrates and an IntersectionObserver fires, plus a staggered
      `transition-delay` — so the hero is scroll-revealed for a scroll that
      never happens, since it's always above the fold.
      **Accepted, not fixed.** Lighthouse throttles to slow-4G + 4× CPU, so the
      real-world delay is far smaller; the fade is a deliberate design choice;
      and the usual reasons to chase LCP (SEO ranking, bounce, conversions)
      don't apply to an invite-only site nobody searches for. _Cheap fix if ever
      wanted:
      swap the JS-gated transition for a pure CSS animation on the hero only,
      keeping scroll-reveal for sections below the fold._

### Operational
- [ ] ⏳ **Supabase backup — owner-triggered, and now due.** The couple decides
      when to take it; do not run backups or exports against production without
      being asked.
      The point of no return is the first real RSVP: from then on the guest list
      holds data that exists nowhere else. The last blocker cleared in Aug 2026,
      so invites are going out and that point is imminent — take one now, and
      again periodically as responses come in.
      _Free tier has no automatic PITR — a manual export from the dashboard, or
      `pg_dump` against the connection string, is the whole safety net._
- [ ] Re-run `supabase/verify.sql` against production (expect 19/19)

---

## Outstanding / Parking Lot

### Database Migrations

> **Applied to the live DB** (all confirmed via `verify.sql`, which is the source of
> truth here — re-run it any time; every check should read PASS ✅).

- [x] Core constraints/function: `rsvp_status` CHECK · `wedding_info.section` UNIQUE · `increment_access_count()` · anon write revoked + anon SELECT policy on `wedding_info`
- [x] **Drop rogue `anon` policies on `vendors`** (verified live via `pg_policies`; only the `wedding_info` public-read policy remains) — Phase 7.5
- [x] **Phase 7.5 index block** (`guest_members(guest_id)`, `guests(rsvp_status)`, `guests(is_active)`) — verify.sql check #5 passing
- [x] **`GRANT ALL ON public.vendors TO authenticated, service_role`** — fixed the vendor-link 404; now guarded by verify.sql check #14
- [x] **§12 Seating** (`seating_tables` + `seat_assignments`, CHECK, partial-unique indexes, RLS, grants) — verify.sql checks #15–19
- [x] **§13 `guests.attending_ceremony BOOLEAN`** (Phase 9) — verify.sql check #7 now expects 5 guest columns
- [ ] _(New couple only)_ Optionally run `supabase/seed.sql` for starter content — safe (`ON CONFLICT DO NOTHING`)

### Tech-Debt Follow-ups (from Phase 7.5 review — deferred, not blocking)
- [x] Fix `lib/database.types.ts` drift vs. `schema.sql` — removed phantom `guests.rsvp_deadline`, corrected `access_logs` (`guest_id` → `invite_token`, `ip_address` non-null), added `admin_users.role`. Reconciled by hand (no CLI creds available); added a header note on regenerating with `supabase gen types` when linked
- [x] Unify server-action error contract — `deleteGuest`/`deleteVendor` now return `{ error }`/`{ success }` like the others; callers check `res?.error`
- [x] Split `GuestManager` (1584 → 999 LOC): extracted `MemberEditor`/`MemberSubRow`/`EditGuestModal` + `types.ts`, then export/template/download logic into `lib/`, then `useGuestFilters`/`useBulkSelection`. Removed dead `toggleSelectAll` that would have selected rows hidden by a filter. _`SettingsForm`/`VendorManager` deferred to resale backlog._
- [~] ~~Move to a nonce-based CSP `script-src`~~ — **decided against (Aug 2026).** `'unsafe-inline'` stays. Rationale: the app has **no HTML-injection sink** (no `dangerouslySetInnerHTML`, no user-supplied HTML rendered; output goes through React escaping or Satori text), so a nonce would guard a hole that doesn't exist. Against that, CSP would have to move into `proxy.ts` and be generated per request, and a mistake blocks scripts and renders the site **blank** — a failure only visible in a browser console. `style-src` would still need `'unsafe-inline'` for React inline styles either way, so it's a partial win at best. Revisit only if a buyer's security review requires it.
- [x] Expose **accent colour + favicon** as settings (admin → Settings → Branding); accent injected on `<html>` with derived dark/light shades, favicon via `generateMetadata`. Values validated in `lib/theme.ts`. _Fonts still hard-coded via `next/font` — a larger follow-up._
- [x] Removed the render-blocking Google Fonts `@import` from 3 CSS modules — `lib/google-fonts.ts` now emits a `<link>` for only the families a page needs. Vendor RSVP page went from **12 families to 2**; the full picker set loads only on admin settings

### Content / UX tweaks (post-Phase 8)
- [x] Hero label is now an optional `hero_label` setting (blank hides it); hero "&" recoloured gold → silver to match the date
- [x] Invite `{guest_name}` format → "main & second +N" (e.g. `Alex & Jordan +2`), replacing the "3 names then & N others" style (`lib/guest-name.ts`, unit-tested)
- [x] Branding settings (accent colour + favicon) — see Tech-Debt Follow-ups above
- [x] Gallery carousel + 20-photo cap — _promoted to Phase 9 above_

### Guest Session & Hardening (post-Phase 9) ✅
> Closing a real leak found in review: the invite token used to live in the URL.
- [x] **Token moved out of the URL into an httpOnly cookie** (`proxy.ts` + `lib/guest-session.ts`). A guest's address bar is now just `/`, so copying "the website link" to someone no longer hands over event details. Recognition also survives losing the link. _Does not stop deliberate sharing — the token IS the credential._
- [x] **RSVP-first nudge** — a guest who hasn't replied is routed to their form before browsing day-of details
- [x] **Declined guests no longer see event/schedule/venue** — split `isInvitedGuest` into `showEventDetails` (recognised **and** not declined); gifting still honours the existing `showOnDecline` setting, so one toggle governs both the RSVP page and the site
- [x] 🚨 **`proxy.ts` was gitignored and had never been committed.** In Next 16 `proxy.ts` IS the middleware file, so Phase 7.5 **rate limiting and Supabase session refresh were never deployed** — they only ever ran locally. Un-ignored, committed, verified (`ƒ Proxy (Middleware)` in the build)
- [x] **Rate limits retuned + admins exempted.** Limits are per-IP per-route-prefix (not per token), so bulk invite export — 2 image fetches per guest from one IP — was being cut off at 20/min. Signed-in admins now bypass the limiter; anonymous limits raised to **200/min** on `/rsvp/` (guests share venue-wifi/CGNAT IPs) and **40/min** on invite images

### Scope decisions for v1 (Aug 2026)

> The owner's own wedding is the v1 user. Scope is frozen: **verify what exists,
> don't add features.** Invitations go out shortly, so anything printed is
> effectively permanent.

- [ ] **Custom Domain** — **blocking for printed invites.** The invite QR encodes
      `new URL(request.url).origin`, i.e. whatever domain the admin was browsing
      when they generated the image. Generate invites from the `.vercel.app`
      domain and every printed card points there forever — reprinting isn't an
      option once they're posted. Buy and connect the domain **before**
      generating invites, then set `NEXT_PUBLIC_SITE_URL` to it.
      _(Confirmed: `NEXT_PUBLIC_SITE_URL` is already set in Vercel production.)_
- [~] **Email invitations via Resend** — **not in v1.** Invites are being sent by
      hand. Possible later in a narrower form: **admin alert emails** (site
      errors, RSVP notifications) rather than guest-facing mail.
- [~] **Travel & Accommodations** — **not in v1.** Moved to the resale backlog
      below; the owner's venue doesn't need it.

### Resale backlog (not needed for the owner's wedding)
> Features that only matter when handing the product to another couple.
- [ ] **Travel & Accommodations** — configurable hotel/travel section
- [ ] Guest-facing **email invitations** (Resend) with embedded QR codes
- [ ] Fonts as a setting (accent colour + favicon already are)
- [ ] Split `SettingsForm` (~1238 LOC) and `VendorManager` (~888) the way
      `GuestManager` was — worth doing when they start to hurt, not before
- [ ] Admin setup wizard; `admin_users.role` (owner/planner) is defined but unused
