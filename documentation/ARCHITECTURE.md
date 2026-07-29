# Architecture

## Tech stack

| Layer | Choice | Notes |
|:------|:-------|:------|
| Framework | Next.js 16 (App Router) | Server Components, Server Actions, route handlers. Middleware lives in `proxy.ts` (Next 16 rename). |
| Database | Supabase / PostgreSQL | With Row Level Security. |
| Auth | Supabase Auth | Email + password for the admin. |
| Storage | Supabase Storage | Public `wedding-photos` bucket for all uploaded imagery. |
| Hosting | Vercel | Zero-config Next.js deploys, auto HTTPS. |
| Styling | Vanilla CSS + CSS Modules | CSS variables for theming; no CSS framework. |
| PDFs / images | `pdf-lib` + `@pdf-lib/fontkit`, `next/og` (Satori) | Run-sheet PDF and invite/run-sheet images. |
| QR codes | `qrcode` | Guest and vendor RSVP links. |
| CSV | `papaparse` (dynamically imported) | Guest list import/export. |

## Two Supabase clients (important)

The single most important architectural rule:

- **`lib/supabase.ts` → `supabaseAdmin`** — service-role client, **bypasses RLS**, `import 'server-only'`. Used in server code for unauthenticated-but-token-scoped flows (guest RSVP, vendor RSVP) and admin-authenticated API routes.
- **`utils/supabase/server.ts` → `createClient()`** — session/anon client, **respects RLS**. Used for admin operations where the logged-in user's session should be enforced.

Guest and vendor public pages read/write via `supabaseAdmin` and are scoped by an
unguessable token — the token is the credential. See [SECURITY.md](SECURITY.md).

## Project structure

```
wedding-website/
├─ app/
│  ├─ page.tsx, LandingClient.tsx      # Public homepage (countdown, story, schedule, venue, gallery, gifting)
│  ├─ layout.tsx                       # Root layout; generateMetadata() pulls couple/date from settings
│  ├─ error.tsx                        # Public error boundary
│  ├─ login/                           # Admin login (Supabase Auth)
│  ├─ admin/
│  │  ├─ layout.tsx                    # Auth gate + sidebar
│  │  ├─ page.tsx, StatsBar.tsx        # Dashboard + RSVP analytics
│  │  ├─ guests/                       # Guest CRUD, CSV import/export, QR/ZIP/PDF (GuestManager.tsx + actions.ts)
│  │  ├─ vendors/                      # Vendor CRUD + run-sheet PDF (VendorManager.tsx + actions.ts)
│  │  ├─ settings/                     # All site settings (SettingsForm.tsx, InviteEditor.tsx, actions.ts)
│  │  └─ error.tsx                     # Admin error boundary
│  ├─ rsvp/[token]/                    # Guest RSVP page + action
│  ├─ vendor-rsvp/[token]/             # Vendor RSVP page + action
│  ├─ invite-not-found/                # Friendly invalid-token page
│  └─ api/
│     ├─ invite/[token]/p1|p2/         # Invite images (front/back) via next/og
│     ├─ invite/test/                  # Invite preview (admin-only)
│     ├─ vendor-runsheet/              # Run-sheet image (admin-only) embedded into the PDF
│     └─ upload-photo/                 # Authenticated image upload to storage
├─ lib/
│  ├─ supabase.ts                      # Service-role client (server-only)
│  ├─ auth.ts                          # requireAuth() guard for admin actions/routes
│  ├─ database.types.ts                # Typed DB schema
│  ├─ settings-defaults.ts             # Single source of truth for JSON section defaults
│  ├─ wedding-info.ts                  # parseJsonSection() helper
│  ├─ wedding-meta.ts                  # getWeddingMeta() — couple/date for metadata & documents
│  ├─ timezones.ts                     # Countdown time-zone options
│  ├─ safe-url.ts                      # URL sanitizers for admin-set links
│  └─ rate-limit.ts                    # In-memory per-IP limiter (used by proxy.ts)
├─ utils/supabase/                     # SSR/session client + middleware helper
├─ proxy.ts                            # Middleware: session refresh + rate limiting
├─ next.config.mjs                     # Image allowlist + security headers (CSP, etc.)
└─ supabase/                           # schema.sql, storage-setup.sql, seed.sql
```

## Data model (summary)

| Table | Purpose | Key columns |
|:------|:--------|:------------|
| `guests` | Primary invitees | `invite_token` (unique), `party_size`, `rsvp_status`, `attending_count`, `token_expires_at`, `is_active`, `ceremony_invited`, `tag` |
| `guest_members` | Named party members under a guest | `guest_id` (FK, indexed), `is_attending`, `sort_order`, `is_active` |
| `vendors` | Vendors + day-of logistics | `invite_token` (unique), `role`, `staff_attending`, `meals_needed`, `field_overrides`, `rsvp_responded` |
| `wedding_info` | All site settings, keyed by `section` | `section` (unique), `title`, `content` (plain string or JSON blob) |
| `admin_users` | Admin bookkeeping | `id` (= auth user id), `email`, `role` |
| `access_logs` | Reserved for access auditing | (not currently written) |

`wedding_info` is a key/value store: simple sections keep a plain string in
`content`; richer sections store JSON (parsed via `lib/wedding-info.ts` with defaults
from `lib/settings-defaults.ts`). See [CONFIGURATION.md](CONFIGURATION.md) for the
full section list.

## Main flows

- **Guest RSVP:** QR → `/rsvp/<token>` → server loads the guest via `supabaseAdmin` (token + `is_active`) → pre-filled form → `submitRSVP` server action validates the token, enforces `party_size`, scopes member updates to the guest, and writes the response.
- **Vendor RSVP:** `/vendor-rsvp/<token>` → same token-scoped service-role pattern → `submitVendorRSVP` updates only the matching vendor row.
- **Invite generation:** the invite editor stores an array of styled text layers per page; `/api/invite/<token>/p1|p2` renders them to images with `next/og`, resolving tokens (`{partner1}`, `{venue_name}`, …) from settings and guest data.
- **Admin:** every mutating action calls `requireAuth()`; pages fetch through the session client and revalidate `/admin` on write.

## Countdown time zone

The homepage countdown anchors midnight of the wedding day to a configurable IANA
time zone (`lib/timezones.ts`), resolved with `Intl` so DST is handled correctly and
the timer reads identically for every guest regardless of their location or the
server's. Default: `America/Port_of_Spain` (−04:00).
