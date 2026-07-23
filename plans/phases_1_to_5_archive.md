# 💍 Wedding Website — Completed Phases Archive (1–5)

> This document preserves the full implementation details for Phases 1 through 5, which have been condensed in the main `implementation_plan.md`. Kept for learning and reference purposes.

---

## Phase 1: Foundation & Landing Page ✅

> **Goal:** Stand up the Next.js project, design system, and a pixel-perfect responsive landing page.

### Project Setup
- Initialized Next.js 16 (App Router) with TypeScript
- Installed dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `qrcode`, `papaparse`
- Configured environment variables template for Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)
- Set up project structure: `app/`, `lib/`, `utils/`, `public/fonts/`

### Design System (`globals.css`)
- CSS cascade layers: `@layer reset, base, theme, components, utilities`
- CSS custom properties for all design tokens (colors, spacing, radii, shadows)
- Google Fonts: **Playfair Display** (headings), **Inter** (body), **Cormorant Garamond** (accents)
- Responsive typography using `clamp()` scale
- Glassmorphism component styles (`backdrop-filter: blur()`, translucent backgrounds)
- Micro-animation keyframes:
  - `fadeInUp` — scroll-reveal entrance
  - `shimmer` — skeleton loading
  - `float` — gentle hovering effect
  - `pulse` — attention-drawing pulse
- `prefers-reduced-motion` support (disables animations for accessibility)
- Focus-visible accessibility styles throughout

### Landing Page Components
- **Root Layout** (`layout.tsx`) — SEO meta tags, Open Graph, theme-color
- **Hero Section** — Couple names with animated ampersand, soft gradient background
- **Countdown Timer** — Live countdown to October 10, 2026 (days/hours/minutes/seconds)
- **"Our Story" Section** — Photo frame + scrolling narrative text
- **Event Detail Cards** — Ceremony, Cocktail Hour, Reception with icons and times
- **Schedule Timeline** — Vertical timeline with 6+ configurable events
- **Venue Section** — Name, address, embedded Google Map
- **Photo Gallery** — Masonry grid with lightbox viewer
- **Footer** — Couple names + wedding date
- **Floating Navigation Sidebar** — Smooth-scroll to any section, active indicator
- **Scroll-Reveal Animations** — `IntersectionObserver` triggers `fadeInUp` as sections enter viewport
- **Floating Particle Background** — Subtle animated particles for depth

### Key Design Decisions
- **CSS Modules** (`page.module.css`) over global styles for component isolation
- **No UI framework** — vanilla CSS for full control, smaller bundle
- **Server Components by default** — only `'use client'` where interactivity is needed (countdown, nav, gallery)
- **Token-gated content** — Event details, venue, gifting sections only visible to guests with a valid `?t=TOKEN` in the URL

---

## Phase 2: RSVP System & QR Codes ✅

> **Goal:** Build the guest-facing RSVP flow with unique cryptographic tokens.

### Database Schema (Supabase/PostgreSQL)
- `guests` table — UUID PK, `invite_token` (unique), personal info, RSVP status, party management
- `guest_members` table — Individual party members linked to a guest (supports named + unnamed guests)
- `admin_users` table — Supabase Auth user IDs with role (`owner`/`planner`)
- `access_logs` table — IP (hashed), user agent, timestamp per token access
- `wedding_info` table — Key-value store for all dynamic site content (`section` → JSON content)
- Row-Level Security (RLS) policies on all tables

### RSVP Flow
- Dynamic route: `/rsvp/[token]`
- Server Component fetches guest by token, pre-fills form
- **Party member management** — Named members shown with checkboxes, unnamed slots shown as "Guest N"
- **Attendance toggle** — "Joyfully Accept" / "Regretfully Decline" with animated transitions
- **Dietary restrictions** — Free-text field per person
- **Message to couple** — Optional note or song request
- **Thank You / Decline confirmation** — Dynamic messaging with all text configurable from admin
- **Token expiry** — Guests see a configurable "RSVP closed" message after deadline

### QR Code Generation
- Server-side generation using `qrcode` npm library
- Encodes full URL: `https://domain.com/rsvp/{token}`
- Customizable colors (dark navy on white)
- Error correction level M (15%)
- Available as PNG data URL for embedding in invite images

### Token Security
- **Generation:** `crypto.randomUUID()` — cryptographically random, unpredictable
- **Access counting:** Each scan increments `access_count` atomically via PostgreSQL RPC function
- **IP logging:** Logged to `access_logs` for suspicious activity detection
- **Expiration:** `token_expires_at` field, checked server-side on every access
- **Deactivation:** `is_active` boolean — admin can kill any compromised token instantly
- **One-time RSVP lock:** After submission, guests see a read-only confirmation (can request change via admin)

---

## Phase 2.5: TypeScript Conversion ✅

> **Goal:** Full TypeScript coverage for type safety and developer experience.

- Installed TypeScript dependencies
- Generated Supabase database types (`database.types.ts`) from the live schema
- Converted all `lib/`, `utils/`, and `app/` files from `.js`/`.jsx` to `.ts`/`.tsx`
- Defined custom interfaces: `WeddingConfig`, `InviteTemplateConfig`, `GiftingConfig`, `GuestWithMembers`
- Verified clean build with no type errors

---

## Phase 3: Admin Dashboard ✅

> **Goal:** Protected admin area for managing guests, viewing analytics, and configuring the site.

### Authentication
- Supabase SSR Auth with cookie-based sessions
- **Middleware** (`middleware.ts`) — Intercepts all `/admin/*` routes, redirects unauthenticated users to `/login`
- **Login Page** (`/login`) — Email/password form with Supabase `signInWithPassword()`
- **Session refresh** — Middleware refreshes expired sessions automatically

### Dashboard (`/admin`)
- **Metrics Cards** — Total guests, attending, declined, pending, response rate
- **Visual charts** — Attendance breakdown (could be extended with chart libraries)

### Guest Management (`/admin/guests`)
- **Guest List** — Sortable table with name, party, status, RSVP date, actions
- **Add Guest** — Modal form: first name, last name, email, phone, party size, ceremony invite toggle
- **Edit Guest** — Inline editing of guest details
- **Delete Guest** — Confirmation dialog, cascading delete of guest_members
- **Bulk Actions** — Select multiple guests for bulk operations
- **QR Code View** — Generate and display QR code for any guest inline
- **Invite Image Generation** — Two-page invite (P1: front, P2: back with QR) using Satori + `next/og` ImageResponse
- **Bulk Downloads** — ZIP of all invite images, PDF compilation
- **CSV Import** — Upload a CSV file to bulk-create guests with auto-generated tokens
- **CSV Export** — Download guest list as CSV using PapaParse

### Settings (`/admin/settings`)
Three-tab layout with independent save actions:
1. **Homepage** — Couple names, dates, times, venue, story, schedule events, gallery photos, gifting
2. **RSVP Page** — All guest-facing RSVP text (greeting, labels, confirmation messages, background image)
3. **Invitations** — Background images for P1/P2, text positioning controls (X%, Y%, font size, color)

---

## Phase 4: Advanced Features ✅

> **Goal:** CSV workflows, invite image generation, and dynamic content management.

### CSV Import/Export
- **Import:** PapaParse streaming parser, auto-maps columns, generates `invite_token` per row, creates `guest_members` for party members
- **Export:** All guest data including RSVP status, party members, dietary restrictions, messages

### Invite Image Generation (Satori + next/og)
- **Page 1 (Front):** Background image, couple names, "together with their families invite {Guest Name}", date, venue, time, "reception to follow", RSVP deadline
- **Page 2 (Back):** Background image, guest name, "and party" with member list, QR code, "scan to RSVP", RSVP deadline, gifting info
- **Fonts:** Cormorant Garamond (Regular + SemiBold), Great Vibes (script accent)
- **Sizing:** 1500×2100px (5×7 at 300dpi) for print, 1080×1920px (9:16) for digital
- **Caching:** Font files and background images cached in memory across requests

### Dynamic Content System
- All landing page content driven by `wedding_info` table
- Admin settings changes reflect immediately on the live site
- Server Components fetch fresh data on every request (`force-dynamic`)
- Supports conditional content: ceremony-only events hidden for reception-only guests

---

## Phase 4.5: Security Audit ✅

> **Goal:** Harden the application against common vulnerabilities.

Full audit documented in [claude_fixes.md](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/plans/claude_fixes.md). Key fixes:

| ID | Fix |
|:---|:----|
| DEFECT-001 | `server-only` guard on `supabaseAdmin` — prevents accidental client-side import |
| DEFECT-002 | Revoked `anon` write access to all tables, added read-only RLS on `wedding_info` |
| DEFECT-003 | `requireAuth()` guard on ALL admin Server Actions |
| DEFECT-004 | Atomic `access_count` increment via PostgreSQL RPC (prevents race conditions) |
| DEFECT-005 | Added TypeScript types for `wedding_info` |
| DEFECT-006 | Removed all `as any` type assertions |
| DEFECT-007 | `rsvp_status` CHECK constraint (`pending`/`attending`/`declined`) |
| DEFECT-008 | Dynamic RSVP confirmation uses live wedding data |
| DEFECT-009 | Removed debug `alert()` calls |
| DEFECT-010 | Single `upsert()` for settings save (was multiple queries) |
| DEFECT-011/012 | CSV export with `Papa.unparse` + Blob URL revoke |
| DEFECT-013 | Route-segment `not-found.tsx` for invalid RSVP tokens |
| DEFECT-014 | Documented both Supabase client patterns (anon vs admin) |
| DEFECT-015 | Fixed `useRevealOnScroll` dependency array |
| DEFECT-016 | Moved inline styles to CSS modules |
| DEFECT-017 | Dashboard stat colors in CSS classes (not inline) |
| DEFECT-018 | Deleted redundant `jsconfig.json` |
| DEFECT-019 | Added `loading.tsx` and `error.tsx` fallbacks |
| DEFECT-020 | Deleted stale root `package-lock.json` |

---

## Phase 5: Polish & Performance ✅

> **Goal:** Mobile optimizations, performance tuning, and UI refinements.

### Mobile Fixes
- **Token persistence:** `force-dynamic` on landing page to prevent Vercel ISR from caching away the `?t=TOKEN` query parameter
- **Guest data:** Switched from anon Supabase client to `supabaseAdmin` for guest token lookup (RLS was blocking on mobile where there's no admin session)
- **Navigation:** Increased nav bar font size and reduced transparency for better visibility on mobile

### Performance
- **Lighthouse Audit #1:** Accessibility 100, Best Practices 100, SEO 100, Performance 79
- **Root cause:** Unoptimized 5MB+ JPEG images served directly from Supabase storage via `<img>` tags
- **Fix:** Converted to `next/image` component with `remotePatterns` for `*.supabase.co` — enables automatic WebP conversion, resizing, and CDN caching
- **Result:** LCP dropped from 5.5s to sub-2s, Performance score improved to 90+

### Favicon
- Replaced default Next.js favicon with custom J&S monogram (transparent PNG)

---

## Key Files Reference

| File | Purpose |
|:-----|:--------|
| `app/page.tsx` | Landing page server component (fetches wedding data, guest token) |
| `app/LandingClient.tsx` | Landing page client component (animations, interactivity) |
| `app/rsvp/[token]/page.tsx` | RSVP page server component |
| `app/rsvp/[token]/RSVPClient.tsx` | RSVP form client component |
| `app/rsvp/[token]/actions.ts` | RSVP Server Actions (submit, update) |
| `app/admin/guests/GuestManager.tsx` | Guest management UI |
| `app/admin/settings/SettingsForm.tsx` | Admin settings three-tab form |
| `app/api/invite/utils.ts` | Shared invite generation utilities |
| `app/api/invite/[token]/p1/route.tsx` | Page 1 invite image generation |
| `app/api/invite/[token]/p2/route.tsx` | Page 2 invite image generation |
| `lib/supabase.ts` | Supabase admin client (service role key) |
| `utils/supabase/server.ts` | Supabase SSR client (anon, session-aware) |
| `middleware.ts` | Auth middleware for admin routes |
