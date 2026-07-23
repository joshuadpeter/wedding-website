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

## Phase 6.5: Final Polish 🔲
- [ ] **Cross-Browser** — Verify on Safari, Firefox
- [ ] **Lighthouse Audit #2** — Final performance & accessibility audit before launch

## Phase 7: Vendor Management 🔲

> Dedicated portal for tracking vendors, staff headcounts, and day-of logistics

### Database
- [ ] Create `vendors` table in Supabase (id, invite_token, company_name, contact_name, role, email, phone, staff_count, dietary_restrictions, arrival_time, notes)
- [ ] Add RLS policies for vendor table

### Admin Portal (`/admin/vendors`)
- [ ] Vendor list — add, edit, delete, categorize by role
- [ ] Vendor meal counter (separate from guest totals)
- [ ] Logistics overview — printable run-sheet with arrival times, contacts, meal requirements
- [ ] Generate vendor invite links

### Vendor RSVP Flow
- [ ] `/vendor-rsvp/[token]` route — vendor-specific form
- [ ] Vendor confirms: staff count needing meals, dietary restrictions, arrival time
- [ ] Real-time updates back to admin portal

## Phase 8: Seating Chart & Venue Entry 🔲

> Table management for admins, and seamless seat finding for guests at the venue

### Admin: Table Management (`/admin/seating`)
- [ ] Table setup — define tables with names/numbers and capacity limits
- [ ] Assignment interface — drag or assign attending guests to tables
- [ ] Filter "Attending but Unassigned" guests
- [ ] Export seating chart as PDF or CSV

### Guest: Individual Seat Finder (Personal QR)
- [ ] Show table assignment on personalised landing page after seating is finalised
- [ ] Admin toggle to control when seating info becomes visible to guests

### Guest: Global Seat Finder (Venue QR)
- [ ] New mobile-first route (`/seating` or `/find-seat`)
- [ ] Generate "Global Venue QR Code" for venue entrance sign
- [ ] Searchable guest directory — type name, reveal table assignment
- [ ] Privacy-first: only show matching guest's seat (not full list)

---

## Outstanding / Parking Lot

### Database Migrations
- [ ] Run schema additions against live Supabase database (if not already applied):
  - `ALTER TABLE` for CHECK constraint on `rsvp_status`
  - `ALTER TABLE` for UNIQUE constraint on `wedding_info.section`
  - `CREATE FUNCTION` for `increment_access_count`
  - `REVOKE` anon write access + add anon SELECT policy on `wedding_info`

### Future Considerations
- [ ] **Travel & Accommodations** — Section with hotel and travel info
- [ ] **Custom Domain** — Set up a custom domain for the wedding site
- [ ] **Email Notifications** — Send digital invitations with embedded QR codes via Resend
