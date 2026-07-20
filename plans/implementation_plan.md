# 💍 Wedding Website — Implementation Plan

> **Wedding Date:** October 10, 2026  
> **Expected Guests:** 150–300  
> **QR Distribution:** Digital (email/WhatsApp) + Printed cards  

---

## Tech Stack

| Layer | Technology | Why |
|:------|:-----------|:----|
| **Framework** | Next.js 16 (App Router) | SSR, Server Actions, dynamic routing, excellent DX |
| **Database** | Supabase (PostgreSQL) | Free tier, real-time, row-level security, auth built-in |
| **Auth** | Supabase Auth | Admin login with email/password, secure session management |
| **Hosting** | Vercel (free tier) | Zero-config Next.js deployment, auto HTTPS, edge functions |
| **QR Generation** | `qrcode` npm library | Server-side QR code generation as PNG/SVG |
| **Styling** | Vanilla CSS + CSS variables | Full design control, no framework overhead |
| **Email** | Resend (or Supabase Edge Functions) | For sending digital invitations with embedded QR codes |

---

## Architecture Overview

```mermaid
graph TB
    subgraph "Guest Flow"
        QR["📱 Scan Unique QR Code"] --> URL["yourwedding.com/rsvp/TOKEN"]
        URL --> VALIDATE["Validate Token"]
        VALIDATE -->|Valid| RSVP["RSVP Form (pre-filled)"]
        VALIDATE -->|Invalid/Expired| ERROR["Invitation Not Found"]
        RSVP --> DB["Supabase (PostgreSQL)"]
    end

    subgraph "Admin Flow"
        ADMIN["🔐 Admin Login"] --> DASH["Admin Dashboard"]
        DASH --> GUESTS["Guest Management"]
        DASH --> ANALYTICS["RSVP Analytics"]
        DASH --> SEATING["Seating Chart"]
        DASH --> EXPORT["Export Data"]
    end

    subgraph "Invitation Flow"
        UPLOAD["Upload Guest List (CSV)"] --> GENERATE["Generate Unique Tokens"]
        GENERATE --> QRGEN["Generate QR Codes"]
        QRGEN --> SEND["Send Digital Invites"]
        QRGEN --> PRINT["Download for Printing"]
    end

    DB --> DASH
```

---

## Data Model

### `guests` Table
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Auto-generated primary key |
| `invite_token` | VARCHAR(64) UNIQUE | Cryptographic token (used in QR URL) |
| `first_name` | VARCHAR | Guest first name |
| `last_name` | VARCHAR | Guest last name |
| `email` | VARCHAR | Guest email (nullable) |
| `phone` | VARCHAR | Guest phone (nullable) |
| `party_name` | VARCHAR | Household/group name (e.g., "The Smith Family") |
| `party_size` | INT | Max allowed +1s / companions |
| `rsvp_status` | ENUM | `pending` / `attending` / `declined` |
| `attending_count` | INT | How many from this invite are attending |
| `dietary_restrictions` | TEXT | Free-text dietary notes |
| `message` | TEXT | Optional message from guest |
| `table_assignment` | VARCHAR | Seating chart reference (nullable, Phase 3) |
| `invite_sent_at` | TIMESTAMP | When the invite was sent |
| `rsvp_responded_at` | TIMESTAMP | When they responded |
| `token_expires_at` | TIMESTAMP | Token expiration date |
| `access_count` | INT | How many times the link was accessed |
| `last_accessed_at` | TIMESTAMP | Last access timestamp |
| `is_active` | BOOLEAN | Can deactivate shared/compromised tokens |
| `created_at` | TIMESTAMP | Record creation time |

### `admin_users` Table
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Supabase Auth user ID |
| `email` | VARCHAR | Admin email |
| `role` | ENUM | `owner` / `planner` |
| `created_at` | TIMESTAMP | Account creation time |

### `access_logs` Table
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Log entry ID |
| `invite_token` | VARCHAR(64) FK | Which token was accessed |
| `ip_address` | VARCHAR | Visitor IP (hashed for privacy) |
| `user_agent` | TEXT | Browser/device info |
| `accessed_at` | TIMESTAMP | Timestamp of access |

### `wedding_info` Table
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Info entry ID |
| `section` | VARCHAR | Section name (e.g., "ceremony", "reception", "registry") |
| `title` | VARCHAR | Display title |
| `content` | TEXT | Rich text content |
| `sort_order` | INT | Display ordering |
| `is_visible` | BOOLEAN | Toggle visibility |
| `updated_at` | TIMESTAMP | Last updated |

---

## Unique Token Security System

### How Tokens Work

1. **Generation:** Each guest receives a cryptographically random token (32 bytes, base64url-encoded → 43 characters). This is NOT a predictable sequential ID.
   ```
   Example: https://yourwedding.com/rsvp/xK9mR2pL7vQw3nT8bF5hY1cU6dA4eJ0g_ZsXi
   ```

2. **Anti-Sharing Protections:**
   - **Access Counting:** Each scan increments `access_count`. If a token is accessed an abnormally high number of times (configurable threshold, e.g., >10), the admin is alerted.
   - **IP Logging:** Access from many different IPs flags suspicious activity.
   - **Token Expiration:** Tokens expire after the RSVP deadline (configurable). Post-deadline scans see a "closed" page.
   - **One-Time RSVP Lock:** Once an RSVP is submitted, the token is locked. Guests see a "Thank you" page with an option to *request* a change (which notifies the admin) rather than directly editing.
   - **Deactivation:** Admin can instantly deactivate any compromised token.

3. **QR Code Contents:** The QR encodes the full URL (`https://domain.com/rsvp/{token}`), nothing else. All sensitive data lives server-side.

---

## Proposed Changes

### Phase 1 — Foundation & Landing Page ✅ COMPLETED

> Core website with beautiful design, couple info, and countdown timer.

#### [NEW] Project Setup
- Initialize Next.js 16 project with App Router
- Set up Supabase project and database schema
- Configure environment variables and deployment pipeline
- Install dependencies: `qrcode`, `@supabase/supabase-js`, `@supabase/ssr`

#### [NEW] [layout.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/layout.tsx)
- Root layout with Google Fonts (e.g., Playfair Display for headings, Inter for body)
- Meta tags, SEO, Open Graph configuration
- Global CSS with design system (colors, typography, spacing variables)

#### [NEW] [page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/page.tsx)
- Hero section with couple names, date, and elegant animation
- Countdown timer to October 10, 2026
- Wedding story / "Our Story" section
- Venue information with map embed
- Event schedule (ceremony, reception, after-party)
- Registry links (optional)
- Footer with contact info

#### [NEW] [globals.css](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/globals.css)
- Design tokens: elegant color palette (golds, ivories, deep greens — customizable)
- Typography system with Playfair Display + Inter
- Responsive breakpoints
- Micro-animations and transitions
- Glassmorphism effects for cards

---

### Phase 2 — RSVP System & QR Codes ✅ COMPLETED

> The core feature: unique invitations and RSVP handling.

#### [NEW] [app/rsvp/[token]/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/rsvp/%5Btoken%5D/page.tsx)
- Dynamic route that validates the token server-side
- Pre-fills guest name and party info
- RSVP form with:
  - Attendance confirmation (attending / not attending)
  - Number of guests attending (capped at `party_size`)
  - Dietary restrictions per guest
  - Optional personal message
- Success/thank-you state after submission
- "Already RSVP'd" state with change-request option

#### [NEW] [app/api/rsvp/route.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/api/rsvp/route.ts)
- POST endpoint to submit RSVP
- Server-side validation (token exists, not expired, not already submitted)
- Rate limiting (max 5 submissions per token per hour)
- Input sanitization

#### [NEW] [app/api/rsvp/[token]/route.ts](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/api/rsvp/%5Btoken%5D/route.ts)
- GET endpoint to fetch guest data by token
- Logs access to `access_logs` table
- Returns only non-sensitive fields (name, party_size, rsvp_status)

#### [NEW] [app/invite-not-found/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/invite-not-found/page.tsx)
- Elegant "Invitation Not Found" page
- No information leakage (doesn't say "invalid token" vs "expired")
- Link to contact the couple

---

### Phase 3 — Admin Dashboard ✅ COMPLETED

> Secure admin portal for managing the wedding.

#### [NEW] [app/admin/login/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/admin/login/page.tsx)
- Secure login form with email/password
- Supabase Auth integration
- Session management with HTTP-only cookies

#### [NEW] [app/admin/layout.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/admin/layout.tsx)
- Protected layout (redirects to login if unauthenticated)
- Admin sidebar navigation
- Dark-themed admin interface

#### [NEW] [app/admin/dashboard/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/admin/dashboard/page.tsx)
- Overview cards: total invited, RSVPs received, attending, declined, pending
- Response rate percentage with visual chart
- Recent RSVP activity feed
- Alerts for suspicious token activity

#### [NEW] [app/admin/guests/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/admin/guests/page.tsx)
- Full guest list with search, sort, and filter
- Bulk CSV import for guest list
- Individual guest editing
- Token generation (single or bulk)
- QR code download (individual or bulk ZIP)
- Invite status tracking (sent, opened, responded)

#### [NEW] [app/admin/invitations/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/admin/invitations/page.tsx)
- Send digital invitations via email
- Preview QR codes before sending
- Track delivery status
- Resend / revoke invitations
- Bulk QR code export for printing (downloadable ZIP with labeled filenames)

#### [NEW] [app/admin/seating/page.tsx](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/app/admin/seating/page.tsx)
- Visual drag-and-drop seating chart editor
- Table layout configuration
- Auto-suggest seating based on guest categories
- Export seating chart as PDF
- Guest-facing seating chart view (accessible after RSVP deadline)

---

### Phase 4 — Advanced Features ✅ COMPLETED

> CSV import/export, admin settings page, dynamic content.

- [x] CSV Import with auto-generated tokens (`papaparse`)
- [x] CSV Export with proper escaping (`Papa.unparse`)
- [x] Admin Settings page for dynamic website content
- [x] Landing page fetches dynamic content from `wedding_info`
- [x] RSVP confirmation view displays dynamic ceremony time and venue name

---

### Phase 4.5 — Code Quality & Security Audit ✅ COMPLETED

> Full codebase audit: 20 defects identified and fixed. See `claude_fixes.md` for full details.

- [x] Security: `server-only` guard on `supabaseAdmin`, RLS lockdown, `requireAuth()` on all admin actions
- [x] Data integrity: Atomic DB operations, CHECK/UNIQUE constraints, upsert optimization
- [x] Type safety: Full TypeScript types for all tables, removed nearly all `as any` casts
- [x] UX: Loading skeletons, error boundaries, styled not-found page, removed debug artifacts
- [x] Code quality: CSS modules for inline styles, proper CSV handling, cleanup of dead files

---

### Phase 5 — Outstanding Work (CURRENT)

> [!IMPORTANT]
> **Database Migration Required:** The schema changes from Phase 4.5 (CHECK constraint, UNIQUE constraint, RPC function, RLS policy changes) must be applied to the live Supabase database. See `README.md` → Database Migrations section.

#### 🟢 Recently Completed
- [x] **Guest Editing** — Full modal editing of guest details, party members, ceremony/printed flags, RSVP deadline.
- [x] **Bulk Guest Import** — Enhanced CSV import with member columns, printed_invite, rsvp_deadline. See `future_features/bulk_guest_and_invites.md`.
- [x] **Gifting & Registry** — Token-gated gifting section on homepage + RSVP confirmation, admin-configurable.
- [x] **RSVP Content Control** — All text on the RSVP page is configurable from Settings.
- [x] **Invite Image Generation** — Per-guest P1/P2 image generation via `next/og` with background images, QR codes, guest names, gifting info.
- [x] **Invite Preview & Download** — Per-guest preview modal + "Download All Invites" button.
- [x] **Guest Arrival Time** — Separate arrival time field in settings; ceremony guests see arrival time, non-ceremony guests see cocktail time on invites.

#### 🔴 Bugs
- [x] **Settings page doesn't persist changes** — Added fallback: if `upsert` fails (no UNIQUE constraint), uses delete+insert per section.
- [x] **MacOS/Safari file picker** — Replaced `button.onClick → input.click()` with native `<label htmlFor>` approach which Safari follows natively.

- [x] **Bulk Select & Delete** — Checkbox column + bulk action toolbar with multi-guest delete, ZIP, PDF.
- [x] **Bulk ZIP Download** — Download All Invites as single ZIP via `jszip` (toolbar + selection).
- [x] **Print-Ready PDF** — Collate `printed_invite` guests into duplex 5×7 PDF via `pdf-lib` (toolbar + selection).
- [x] **RSVP Expiry Column** — `token_expires_at` shown in guest table with expired (red) and upcoming (amber) highlighting.

#### 🟡 Features to Build
- [x] **Search & Filter** — Real-time text search + status/ceremony/printed filter dropdowns + "Clear Filters" button.
- [x] **Compact / Expanded View** — Toggle between full and compact table views, persisted in localStorage.
- [x] **Summary Stats Bar** — Total Guests / Attending / Declined / Pending / Total Heads counts at top of guest list.
- [x] **Guest Tag Field** — Free-form tag column with autocomplete, pill badge, filter dropdown, CSV support.
- [x] **Collapsible Sidebar** — Icon-only mode with smooth transition, localStorage persistence, active link highlighting.
- [x] **Table Layout Optimization** — Full-width container, tighter padding, horizontal scroll, compact action buttons.
- [x] **Image Gallery** — Photo gallery section on the landing page with masonry grid and lightbox viewer.
- [x] **Interactive Venue Map** — Google Maps embed configured in admin settings.
- [x] **Admin RSVP Override** — Edit guest RSVP status and member attendance directly from the admin panel.
- [x] **RSVP Background** — Configurable background image for RSVP pages.
- [x] **Configurable RSVP Text** — Attendance question, party member text, and solo guest message all editable in settings.

#### 🔵 Polish (Phase 6 — UI Polish & Design Refresh)
- [x] **Admin Guest Table** — Table hover/zebra (dusty-blue oklch tint), modal entrance animations (overlay fade + panel spring scale-up), save feedback pop-in animation.
- [x] **Landing Page** — Staggered gallery reveal animations (`--stagger` CSS variable + `galleryReveal` keyframe), detail card opacity transitions.
- [ ] **Invite Image Fonts** — Review and adjust font size multipliers on P1/P2.
- [x] **RSVP Page** — Accent glow focus rings, button scale+shadow hover, active press feedback, party member slide-in animation (`slideInMembers`), solo message slide-in.
- [x] **Settings Page** — Save success pop-in animation (green pill with spring easing).
- [x] **Mobile Polish** — RSVP: stacked radio buttons, 48px min-height buttons, 16px font-size (prevents iOS zoom), full-width layout. Landing: footer nav overlap fixed (`padding-block-end` clearance). All sections verified at 375px.
- [x] **Mobile Testing** — Browser-automated tests at 375×812 across: Landing (hero, story, gallery, footer), RSVP solo guest, RSVP party of 4 (ceremony), RSVP party of 3 with deadline. All pass.
- [ ] **Cross-Browser** — Verify on Chrome, Safari, Firefox.
- [ ] **Lighthouse Audit** — Performance and accessibility targeting 90+ scores.

#### 🟢 Deployment
- [x] Configure production Supabase with all schema changes
- [x] Deploy Next.js app to Vercel — site is live
- [x] Version control — private GitHub repo at `joshuadpeter/wedding-website`, SSH, initial commit `86cd172`
- [ ] Set up custom domain (if desired)
- [ ] Configure production environment variables (done via Vercel dashboard)

---

## User Review Required

> [!IMPORTANT]
> **Prerequisites:** You'll need to install **Node.js** (v20+) on your machine. I recommend using [Homebrew](https://brew.sh) → `brew install node`. We'll also need to set up a free [Supabase](https://supabase.com) account and a free [Vercel](https://vercel.com) account for deployment.

> [!IMPORTANT]
> **Domain Name:** Do you have a custom domain in mind? (e.g., `janeandjohn2026.com`). Vercel provides free `*.vercel.app` subdomains, but a custom domain makes the QR codes and invitations look much more polished.

> [!IMPORTANT]
> **Design Theme:** The plan uses an elegant gold/ivory/deep-green palette with serif typography. Please share any preferences for colors, style (modern minimal vs. classic elegant vs. romantic floral), or a mood board if you have one.

> [!WARNING]
> **Email Sending:** Sending invitation emails requires a transactional email service. [Resend](https://resend.com) offers 3,000 free emails/month which is plenty for 150–300 guests. You'll need a verified sending domain for professional delivery.

## Open Questions

1. **Couple Names:** What are the names to display on the website? (Used for hero section, page titles, meta tags)
2. **Venue Details:** Do you have ceremony and reception venue names/addresses to include?
3. **Plus-Ones Policy:** Should guests be allowed to add plus-ones, or is the party size strictly pre-defined by you?
4. **Content Sections:** Beyond the core sections (Our Story, Venue, Schedule, RSVP), are there any specific sections you want? (e.g., Wedding Party, Travel & Accommodation, FAQ, Dress Code)
5. **Multilingual:** Do you need the site in more than one language?
6. **Photo Assets:** Do you have engagement photos or couple photos ready to use on the site?

---

## Verification Plan

### Automated Tests
```bash
# Unit tests for token generation and validation
npm run test:unit

# Integration tests for RSVP API endpoints
npm run test:integration

# E2E tests for guest and admin flows
npx playwright test
```

### Manual Verification
- **QR Code Testing:** Generate test QR codes and scan with multiple devices (iOS/Android)
- **RSVP Flow:** Complete end-to-end RSVP submission with test tokens
- **Admin Dashboard:** Verify all CRUD operations, filtering, export
- **Security Testing:** Attempt access with invalid/expired/deactivated tokens
- **Responsive Testing:** Verify on mobile, tablet, and desktop breakpoints
- **Performance:** Lighthouse audit targeting 90+ scores across all metrics
- **Cross-Browser:** Test on Chrome, Safari, Firefox, and mobile browsers

---

## Phased Delivery Timeline

| Phase | Status | Milestone |
|:------|:-------|:----------|
| **Phase 1** | ✅ Done | Landing page with design system, animations, responsive layout |
| **Phase 2** | ✅ Done | RSVP system with token auth, server actions, styled error pages |
| **Phase 2.5** | ✅ Done | Full TypeScript conversion |
| **Phase 3** | ✅ Done | Admin dashboard, guest management, QR codes, login/auth |
| **Phase 4** | ✅ Done | CSV import/export, admin settings, dynamic content |
| **Phase 4.5** | ✅ Done | Security audit — 20 defects fixed |
| **Phase 5** | 🔄 Current | Bug fixes, new features, invite image generation, mobile polish, deployment |
| **Feature: Bulk Import** | ✅ Done | Enhanced CSV with members, printed_invite flag |
| **Feature: Settings Expansion** | ✅ Done | Gifting, RSVP content, invite template config |
| **Feature: Invite Generation** | ✅ Done | P1/P2 image API, preview modal, download all, arrival/cocktail time |
| **Feature: Bulk Actions** | ✅ Done | Multi-select, bulk delete, ZIP download, print-ready PDF, selection-scoped ZIP/PDF |
| **Feature: Guest UX** | ✅ Done | Search/filter bar, compact/expanded view toggle, summary stats bar |
| **Phase 6** | 🔲 Planned | UI polish & design refresh (admin, landing, invites, RSVP, mobile) |
| **🎯 Wedding** | **October 10, 2026** | **🎉** |
