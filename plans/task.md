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

### Verification
- [x] Dev server runs without errors
- [x] All sections render correctly
- [ ] Lighthouse performance audit
- [ ] Mobile device testing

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

## Phase 5: Outstanding Work

### Bugs to Fix
- [ ] **Settings page doesn't update the live website** — The `upsert` requires a `UNIQUE` constraint on `wedding_info.section` that must be applied to the live Supabase database. Run the migration SQL in the Supabase SQL Editor (see `schema.sql` sections 4 & 5).
- [ ] Fix MacOS/Safari file picker popup issue for CSV Import (drag-and-drop works as workaround)

### Database Migrations Required
- [ ] Run the new schema additions against the live Supabase database:
  - `ALTER TABLE` for CHECK constraint on `rsvp_status`
  - `ALTER TABLE` for UNIQUE constraint on `wedding_info.section`
  - `CREATE FUNCTION` for `increment_access_count`
  - `REVOKE` anon write access + add anon SELECT policy on `wedding_info`

### Features to Add
- [ ] **Mobile Polish**: Deep-dive review of mobile layout, touch targets, responsiveness
- [ ] **Image Gallery**: Photo gallery on the landing page
- [ ] **Interactive Venue Map**: Embed or custom map for venue location
- [ ] **Travel & Accommodations**: Section with hotel and travel info
- [ ] **Guest Editing**: Edit existing guest details from admin panel
- [ ] **Search & Filter**: Search/sort/filter on guest list

### Deployment
- [ ] Configure production Supabase database with all schema changes
- [ ] Deploy to Vercel
- [ ] Set up custom domain (if desired)
