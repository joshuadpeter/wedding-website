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
        DASH --> VENDORS["Vendor Management"]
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
| `table_assignment` | VARCHAR | Legacy party-level seating note. Superseded by `seat_assignments` (per-person) in Phase 8 |
| `invite_sent_at` | TIMESTAMP | When the invite was sent |
| `rsvp_responded_at` | TIMESTAMP | When they responded |
| `token_expires_at` | TIMESTAMP | Token expiration date |
| `access_count` | INT | How many times the link was accessed |
| `last_accessed_at` | TIMESTAMP | Last access timestamp |
| `ceremony_invited` | BOOLEAN | FALSE = reception-only invite, TRUE = ceremony + reception |
| `attending_ceremony` | BOOLEAN | **Phase 9.** Their answer to "will you attend the ceremony?" — `NULL` = not asked / legacy (counted as attending), `TRUE` = ceremony, `FALSE` = reception only. Whole-party |
| `printed_invite` | BOOLEAN | Receives a physical 5×7 printed invite |
| `tag` | TEXT | Free-form grouping tag (e.g. "Family", "Bride Party") |
| `is_active` | BOOLEAN | Can deactivate shared/compromised tokens |
| `created_at` | TIMESTAMP | Record creation time |

### `vendors` Table (Phase 7 — ✅ Implemented)
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Auto-generated primary key |
| `invite_token` | VARCHAR(64) UNIQUE | Unique token for vendor RSVP forms |
| `company_name` | VARCHAR | e.g., "Capture Photography" |
| `contact_name` | VARCHAR | Point of contact |
| `role` | VARCHAR | Photographer, Band/DJ, Caterer, etc. |
| `email` | VARCHAR | Vendor email (nullable) |
| `phone` | VARCHAR | Vendor phone (nullable) |
| `staff_attending` | INT | Number of vendor staff on-site |
| `meals_needed` | INT | Number of vendor meals required |
| `dietary_restrictions`| TEXT | Dietary needs for vendor staff |
| `arrival_time` | VARCHAR | Expected load-in/arrival time |
| `notes` | TEXT | Admin/vendor notes |
| `field_overrides` | JSONB | Per-vendor field visibility overrides |
| `rsvp_responded` | BOOLEAN | Whether vendor has submitted the form |
| `rsvp_responded_at` | TIMESTAMP | When they responded |
| `created_at` | TIMESTAMP | Record creation time |

### `admin_users` Table
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Supabase Auth user ID |
| `email` | VARCHAR | Admin email |
| `role` | ENUM | `owner` / `planner` |
| `created_at` | TIMESTAMP | Account creation time |

### `wedding_info` Table
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Info entry ID |
| `section` | VARCHAR (UNIQUE) | Section key (e.g., `couple`, `wedding_date`, `wedding_timezone`, `ceremony`, `rsvp_content`, `vendor_form`) |
| `title` | VARCHAR | Display title / primary value |
| `content` | TEXT | Plain string **or** a JSON blob (parsed via `lib/wedding-info.ts` with defaults from `lib/settings-defaults.ts`) |
| `sort_order` | INT | Display ordering |
| `is_visible` | BOOLEAN | Toggle visibility (drives the public-read RLS policy) |
| `updated_at` | TIMESTAMP | Last updated |

> **Key/value store, not a rigid schema.** `wedding_info` is upserted on the unique
> `section` key; simple sections keep a string in `content`, richer ones store JSON.
> This is what makes the whole site configurable without migrations. See
> [CONFIGURATION.md](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/documentation/CONFIGURATION.md) for the full section list.

### `guest_members` Table (party members)
| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | UUID (PK) | Member ID |
| `guest_id` | UUID (FK → guests, **indexed**) | Owning invite; cascade delete |
| `first_name` / `last_name` | VARCHAR | Member name |
| `dietary_restrictions` | TEXT | Admin-only (not shown on the RSVP form) |
| `is_attending` | BOOLEAN | NULL = not yet responded |
| `sort_order` | INT | Display order within the party |
| `is_active` | BOOLEAN | Soft delete |

### `seating_tables` / `seat_assignments` Tables (Phase 8 — ✅ Implemented)

| `seating_tables` | Type | Description |
|:-----------------|:-----|:------------|
| `id` | UUID (PK) | Table ID |
| `name` | VARCHAR | Display name (e.g. "Table 1", "Sweetheart") |
| `capacity` | INT | Seat limit — enforced by the app, not a DB constraint |
| `sort_order` | INT | Board display order (drag-to-reorder) |

| `seat_assignments` | Type | Description |
|:-------------------|:-----|:------------|
| `id` | UUID (PK) | Assignment ID |
| `table_id` | UUID (FK → seating_tables, **indexed**) | Cascade delete |
| `guest_id` | UUID (FK → guests) | Set for a primary guest |
| `guest_member_id` | UUID (FK → guest_members) | Set for a party member |

> **Polymorphic, per-person.** Exactly one of `guest_id` / `guest_member_id` is set,
> enforced by the `one_assignee` CHECK. Partial-unique indexes (`uniq_seat_guest`,
> `uniq_seat_member`) guarantee nobody is seated twice. Both tables are
> authenticated-only with **no anon policy** — the public seat finder reads them
> through the service-role client server-side.

### Indexes (Phase 7.5 + 8)
`guest_members(guest_id)` · `guests(rsvp_status)` · `guests(is_active)` ·
`seat_assignments(table_id)` + the partial-unique seat indexes — plus the implicit
indexes on primary keys and the unique `invite_token` columns. Added because
`guest_members` is joined on every RSVP/guest-list load, and the guest filters and
seating lookups are hot paths.

---

## Proposed Changes

### Phase 1–5 ✅ COMPLETED

> Full details for all completed phases have been archived in [phases_1_to_5_archive.md](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/plans/phases_1_to_5_archive.md) for reference and learning.
>
> **Summary:** Core website, RSVP system with QR codes, Admin Dashboard (guest management, CSV import/export, analytics), Dynamic Settings, Security Audit (20 defects fixed), Invite Image Generation, Mobile Optimizations, Performance Tuning (Lighthouse 100/100/100/90+), Favicon.

---

### Phase 6 — Settings UX & Invite Editor v2 ✅

> Two upgrades: (1) Convert the settings sidebar to a dropdown for more content space, and (2) rebuild the invite editor with a dynamic text layer system.

#### 6A. Settings Sidebar → Dropdown

**Problem:** The current sidebar (Homepage / RSVP Page / Invitations) takes 220px of horizontal space, leaving the content area cramped — especially for the invite editor which needs room for both a preview and controls.

**Solution:** Replace the sidebar with a dropdown `<select>` or segmented control at the top of the settings page. The full page width is then available for content.

##### [MODIFY] `app/admin/settings/SettingsForm.tsx`
- Replace the `settingsLayout` grid (sidebar + content) with a stacked layout:
  1. A dropdown selector at the top: `Homepage | RSVP Page | Invitations`
  2. The selected section's content below, taking the full width
- Remove the `sidebar`, `sidebarLink`, `sidebarLinkActive` CSS classes

##### [MODIFY] `app/admin/settings/settings.module.css`
- Replace sidebar grid styles with a dropdown/segmented control
- Content area becomes full-width

---

#### 6B. Invite Editor v2 — Dynamic Text Layer System

**Problem (v1):** The current editor has fixed, hardcoded elements (couple name, date, venue, etc.) with slider controls for size only. You can't adjust font family, color, or spacing per element. You also can't add, remove, or reorder lines.

**Solution:** Replace the fixed elements with a **dynamic array of text layers**. Each layer is an object in an array with full control over every visual property. The preview updates live as any value changes.

##### Data Model: `TextLayer`

```typescript
interface TextLayer {
  id: string;              // unique ID (uuid)
  label: string;           // human-readable name, e.g. "Couple Name 1"
  type: LayerType;         // determines what content this layer renders (see below)
  text?: string;           // only used when type = "text" — custom text content
  fontFamily: string;      // "Cormorant" | "CormorantBold" | "GreatVibes"
  fontSize: number;        // multiplier (e.g. 0.052 = 5.2% of image width)
  color: string;           // hex, e.g. "#1a2844"
  letterSpacing: string;   // CSS value, e.g. "0.18em"
  textTransform: string;   // "uppercase" | "none"
  marginTop: number;       // multiplier (e.g. 0.03 = 3% of image height)
  textAlign: string;       // "center" | "left" | "right"
}

type LayerType =
  // Content auto-populated from site settings:
  | "partner1"           // → "JOSHUA PETER" (from couple settings)
  | "partner2"           // → "SASHA RAMDHAN"
  | "wedding_date"       // → "October 10, 2026"
  | "ceremony_time"      // → "2:00 PM"
  | "venue_name"         // → "The Anchorage"
  | "venue_address"      // → "Hart's Cut, Chaguaramas, Trinidad"
  | "rsvp_deadline"      // → "RSVP by September 1st 2026"
  // Content from guest-specific data:
  | "guest_name"         // → "John & Jane Smith" (from invitation token)
  | "party_heading"      // → "AND PARTY" (if party_size > 1)
  | "party_members"      // → List of party member names
  // Special rendered elements:
  | "qr_code"            // → Renders the guest's RSVP QR code image
  | "gifting"            // → Pulls gifting heading + message from site settings
  // Freeform:
  | "text"               // → Uses the `text` field for custom content
```

##### How Types Work

| Type | Content Source | Editable Text? | Use Case |
|:-----|:-------------|:---------------|:---------|
| `partner1` | Couple settings | No (auto) | "JOSHUA PETER" |
| `partner2` | Couple settings | No (auto) | "SASHA RAMDHAN" |
| `wedding_date` | Wedding date setting | No (auto) | "October 10, 2026" |
| `ceremony_time` | Ceremony time setting | No (auto) | "2:00 PM" |
| `venue_name` | Venue settings | No (auto) | "The Anchorage" |
| `venue_address` | Venue settings | No (auto) | "Hart's Cut, Chaguaramas" |
| `rsvp_deadline` | Token expiration | No (auto) | "RSVP by September 1st 2026" |
| `guest_name` | Invitation data | No (auto) | "John & Jane Smith" |
| `party_heading` | Party size logic | No (auto) | "AND PARTY" |
| `party_members` | Party member list | No (auto) | Renders each member name |
| `qr_code` | Generated QR | No (auto) | QR code image — `fontSize` controls size |
| `gifting` | Gifting settings | No (auto) | Registry heading + message |
| `text` | `text` field | **Yes** | Custom: "&", "reception to follow", poems, etc. |

> **Key benefit:** When you change the venue name in Homepage settings, every invite layer with `type: "venue_name"` automatically updates — no need to manually edit invite text.

In the editor UI, when a layer's type is set to anything other than `"text"`, the text input is hidden and replaced with a read-only preview showing the resolved content. The user can still change font, size, color, spacing, etc.

##### Default Layer Presets

P1 ships with a sensible default array (~9 layers) matching the current invite layout. Users can modify any layer, add new ones (e.g., a custom poem line), or delete ones they don't want.

##### Editor UI

Each layer is an **expandable row** in a list:

```
┌─────────────────────────────────────────────────────┐
│ ▸ partner1               JOSHUA PETER    [↑][↓][✕] │
├─────────────────────────────────────────────────────┤
│ ▾ text                                              │
│   Type:          [ text              ▾]             │
│   Text:          [  &  ]                            │
│   Font:          [ GreatVibes        ▾]             │
│   Size:          [ 0.07    ]  Color: [■ #1a2844]   │
│   Letter Spacing:[ 0em     ]  Transform: [none  ▾]  │
│   Margin Top:    [ 0.005   ]  Align: [center    ▾]  │
├─────────────────────────────────────────────────────┤
│ ▾ venue_name                                        │
│   Type:          [ venue_name        ▾]             │
│   Preview:       THE ANCHORAGE  (auto-populated)    │
│   Font:          [ CormorantBold     ▾]             │
│   Size:          [ 0.026   ]  Color: [■ #1a2844]   │
│   Letter Spacing:[ 0.15em  ]  Transform: [upper ▾]  │
│   Margin Top:    [ 0.01    ]  Align: [center    ▾]  │
├─────────────────────────────────────────────────────┤
│ ▸ partner2               SASHA RAMDHAN  [↑][↓][✕] │
│ ▸ qr_code                [QR preview]   [↑][↓][✕] │
│ ▸ gifting                Registry info   [↑][↓][✕] │
│ ...                                                │
│                        [+ Add Layer]               │
└─────────────────────────────────────────────────────┘
```

- **Collapsed**: Shows type + resolved content preview + reorder/delete buttons
- **Expanded**: Shows type dropdown, conditional text input (only for `type: "text"`), and all style fields
- **Type dropdown**: Changing the type instantly updates the preview with the new resolved content
- **Live preview**: Updates instantly as any field value changes
- **Reorder**: ↑/↓ buttons move layers in the array
- **Delete**: ✕ removes a layer
- **Add Layer**: Appends a new layer (defaults to `type: "text"` with placeholder content)

##### Implementation Files

###### [REWRITE] `app/admin/settings/InviteEditor.tsx`
- Replace fixed slider UI with the dynamic layer list described above
- State is an array of `TextLayer` objects
- Each row is an accordion — collapsed shows type + preview, expanded shows type dropdown + style fields
- Text input only shown when `type === "text"`
- `onChange` callback passes the full array back to the parent form

###### [REWRITE] `app/admin/settings/invite-editor.module.css`
- New styles for accordion rows, input grids, reorder buttons

###### [MODIFY] `app/api/invite/utils.ts`
- Replace the current per-element multiplier fields with `p1Layers: TextLayer[]` and `p2Layers: TextLayer[]`
- Export `DEFAULT_P1_LAYERS` and `DEFAULT_P2_LAYERS` arrays with the preset layout
- Add `resolveLayerContent(layer, context)` function that returns the rendered text (or image element for `qr_code`) based on the layer's `type`:
  - `partner1` → reads `context.partner1Name`
  - `venue_name` → reads `context.venueName`
  - `qr_code` → returns QR image element
  - `gifting` → reads `context.giftingHeading` + `context.giftingMessage`
  - `text` → returns `layer.text`

###### [REWRITE] `app/api/invite/[token]/p1/route.tsx`
- Replace the fixed JSX tree with a `.map()` over `config.template.p1Layers`
- Each layer renders as a `<div>` with the layer's style properties
- Template variables resolved via `resolveLayerContent()`

###### [REWRITE] `app/api/invite/[token]/p2/route.tsx`
- Same treatment as P1, iterating over `p2Layers`
- Special handling for QR code layer (renders as image instead of text)

###### [MODIFY] `app/api/invite/test/route.tsx`
- Accept layer overrides from query params or POST body
- Used by the "Generate Server Preview" button in the editor

###### [MODIFY] `app/admin/settings/actions.ts`
- Serialize the full layer arrays as JSON when saving

###### [MODIFY] `app/admin/settings/page.tsx`
- Parse layer arrays from `wedding_info` and pass to the form

#### 6G. Countdown Timer & Celebration Effects ✅

**Problem:** The countdown timer showed different times on localhost vs Vercel due to timezone parsing. Additionally, there was no celebration when the countdown reached zero.

**Solution:**
1. Pin the wedding date calculation to explicit EDT offset (`-04:00`) to ensure consistency. _(⚠️ Superseded in Phase 7.5C — the hardcoded offset was replaced by a configurable, DST-safe time zone setting.)_
2. Add firework ember celebration animation triggered when `time.complete` is true.
3. Add divider style options to the invite editor.
4. Update the app icon with a white rounded background.

##### [MODIFY] `app/LandingClient.tsx`
- Fix `WEDDING_DATE` parsing to use explicit `T00:00:00-04:00` offset
- Add firework ember state generation (3 burst centers, ~95 glowing sparks)
- Compute burst trajectories from angle/distance on render
- Use `useEffect` mount-only randomization to avoid hydration mismatch

##### [MODIFY] `app/page.module.css`
- Add `.fireworkContainer` and `.ember` styles with `box-shadow` glow effect
- Add `@keyframes emberBurst` — two-phase animation: fast burst (0–15%) then slow drift (15–100%)
- Add `.countdownComplete` with `celebratePulse` animation

##### [MODIFY] `app/admin/settings/InviteEditor.tsx`
- Add divider style selector (solid, dashed, dotted, double, ornamental SVGs)

##### [MODIFY] `app/icon.png`
- Added white background with rounded edges via Pillow script

---

### Phase 7 — Vendor Management ✅

> Dedicated portal for tracking vendors, their staff headcounts (for vendor meals), and day-of logistics, kept entirely separate from the guest list.

#### 1. Admin: Vendor Portal (`/admin/vendors`) ✅
- Vendor CRUD with 11 role categories.
- Stats bar with total vendors, staff on-site, vendor meals, response rate.
- Per-vendor field visibility toggles.
- Vendor RSVP link generation with copy-to-clipboard.
- Expandable row details with inline edit/delete.
- Run-sheet PDF generation (client-side via `pdf-lib` + `@pdf-lib/fontkit`):
  - Calligraphy letterhead (Great Vibes) with dynamic couple names and date from settings.
  - Summary cards, meals callout, vendor cards grouped by role.
  - Page numbers and footers, WinAnsi-safe encoding.

#### 2. Vendor: RSVP Flow ✅
- `/vendor-rsvp/[token]` — vendor-specific centered form.
- Fields: staff count, meals needed, dietary restrictions, arrival time, notes.
- Thank you page with "Update My Details" button.

#### 3. Vendor Form Settings (Admin Settings) ✅
- Customisable design: background image, card background (color picker), card radius, accent color.
- Typography: heading/body font (14 Google Fonts), heading/body font sizes, heading/body colors.
- Content: heading, subheading, submit label, thank you title/body.
- Default field visibility toggles.
- Live preview panel — all changes render in real time before saving.

#### Key Files
- `app/admin/vendors/page.tsx` — Server component, fetches vendors + couple names/date
- `app/admin/vendors/VendorManager.tsx` — Client component, full CRUD + PDF generation
- `app/admin/vendors/actions.ts` — Server actions for add/update/delete
- `app/vendor-rsvp/[token]/page.tsx` — Server component, key mapping from DB to client
- `app/vendor-rsvp/[token]/VendorRSVPClient.tsx` — Client form with CSS variable theming
- `app/vendor-rsvp/[token]/vendor-rsvp.module.css` — Vendor form styles + Google Fonts import
- `app/admin/settings/SettingsForm.tsx` — Vendor tab with all design/content/field controls + live preview

---

### Phase 7.5 — Security Hardening, Configurability & Resale Readiness ✅

> A cross-cutting pass driven by a full three-part project review (security, code quality,
> resale readiness). Goal: make the app secure enough to trust with real guest/vendor PII,
> and generic enough to hand to — or sell to — another couple. Review output lives in
> [security_hardening_plan.md](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/plans/security_hardening_plan.md).

#### A. Full Project Review ✅
- Three parallel read-only audits — **security**, **code-quality/architecture**, and **resale readiness** — each producing a ranked findings list. Top-severity findings were verified directly against the source before acting.

#### B. Security Hardening ✅
- **Vendor flow → service-role client.** The public vendor page/action used the anon (RLS-bound) client, but the `vendors` table had no `anon` policy — so the flow was either broken or (as found in the *live* DB) propped up by two rogue `anon USING (true)` policies that exposed the **entire vendor roster** (contacts, phone, email, notes) and allowed anyone to overwrite any vendor row. Moved all vendor reads/writes to `supabaseAdmin`, scoped by the invite token, mirroring the guest flow. The rogue policies were dropped in the live DB.
  - 💡 **Concept — the RLS / service-role boundary:** unauthenticated flows should reach the DB only through *server-only* service-role code scoped by an unguessable token. Never depend on an `anon USING (true)` policy — it's readable by the whole internet via the REST API.
- **Auth added** to `/api/vendor-runsheet` and `/api/invite/test` (`requireAuth()`); vendor update now verifies the affected row count.
- **Guest RSVP access control:** member updates scoped to `guest_id` (fixes an **IDOR**); `party_size` enforced (no headcount inflation / unbounded inserts); `is_active` enforced on submit; free-text length caps.
  - 💡 **Concept — IDOR (Insecure Direct Object Reference):** when the service-role client bypasses RLS, *every* write must be scoped to the caller's own records in application code, or a token holder can mutate other people's rows by guessing IDs.
- **Rate limiting** — `lib/rate-limit.ts` (in-memory, per-IP sliding window) applied in `proxy.ts` to the public image/RSVP routes.
- **Security headers** in `next.config.mjs`: Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS, `Referrer-Policy`, `Permissions-Policy`.
- **Reduced data exposure:** public pages now serialize only the fields they render (internal columns like `tag`, `table_assignment`, `access_count`, dietary notes, vendor `notes` stay server-side).
- **Upload + sink hardening:** storage key extension derived from the validated MIME type (not the filename); `lib/safe-url.ts` sanitizes admin-set links (`https:`-only) and map embeds (Google-hosts-only); CSS `url()` values quote-escaped.

#### C. Configurable Countdown Time Zone ✅
- Replaced the hardcoded `-04:00` pin with a **`wedding_timezone`** setting (IANA dropdown in `lib/timezones.ts`, chosen in Homepage settings). `LandingClient` resolves "midnight on the wedding day in that zone" DST-safe via `Intl`. Default `America/Port_of_Spain` reproduces the previous behavior exactly.
  - 💡 **Concept — wall-clock time vs. an instant:** "midnight in a time zone" is not a fixed UTC offset — the offset changes with DST. Compute the absolute instant from the IANA zone (via `Intl.DateTimeFormat`), so the countdown reads identically for every guest regardless of their device's zone.

#### D. Quality Cleanups ✅
- **DB indexes:** `guest_members(guest_id)`, `guests(rsvp_status)`, `guests(is_active)` (idempotent, in `schema.sql`).
- **Single source of truth** for JSON section defaults (`lib/settings-defaults.ts`) — previously copy-pasted across 4 files — and one parse helper (`lib/wedding-info.ts`).
  - 💡 **Concept — DRY defaults:** duplicated default objects silently drift apart; centralizing them means a copy change can't disagree with a read.
- `papaparse` converted to a dynamic `import()` (out of the initial bundle); removed unused deps `html2pdf.js` + `jimp` (pruned ~1,143 lockfile lines); added a public `app/error.tsx` boundary.
- **Since resolved** (were deferred here): unified the server-action error contract (`deleteGuest`/`deleteVendor` return `{ error }`), and fixed the `database.types.ts` drift by hand against `schema.sql` (no CLI creds for `supabase gen types`). Also shipped **accent-colour + favicon** as `theme` settings.
- **Still deliberately deferred**: splitting the large manager components — now lower risk, since the E2E suite provides a regression net.
- **Decided against**: nonce-based CSP. `'unsafe-inline'` remains in `script-src`. There is no HTML-injection sink in the app for a nonce to protect, while the change would move CSP into per-request middleware where a mistake renders the site blank. Revisit only if a security review requires it.
  - 💡 **Concept — judgment over checklist:** a "cleanup" that's lateral churn (or risky to verify) on a live production app is worth deferring with a written rationale rather than doing for completeness.

#### E. De-brand for Resale + Documentation ✅
- **Metadata from settings:** `app/layout.tsx` uses `generateMetadata()` (via `lib/wedding-meta.ts`) so the browser title, description, and Open Graph share cards come from the `couple`/`wedding_date` settings. Same for the invite-not-found title and the vendor run-sheet PDF header/footer.
- **Fixed a genuine bug:** the RSVP confirmation screen showed a **hardcoded** date — it now reads the date setting.
- Neutralized all remaining "Joshua/Sasha/October 10 2026/venue" fallbacks and editor example strings; only empty/placeholder content shows on a fresh, unconfigured install.
- **PDF calligraphy fix:** the run-sheet fetched its Great Vibes font from Google Fonts, which the new CSP `connect-src` blocked (silent fallback to Helvetica). Switched to the self-hosted `public/fonts/GreatVibes-Regular.ttf`.
  - 💡 **Concept — CSP directives are per-capability:** `connect-src` governs `fetch()`/XHR, while `font-src`/`style-src` govern CSS-loaded fonts. A font pulled via `fetch()` is a `connect-src` request — self-hosting the asset is safer than widening the policy.
- **Documentation folder** (`documentation/`): SETUP, ARCHITECTURE, CONFIGURATION, SECURITY, REBRANDING + an index; replaced the boilerplate app `README.md`. Added `supabase/seed.sql` (`ON CONFLICT DO NOTHING`, so it can never overwrite live settings).

**Key new files:** `lib/{rate-limit,safe-url,timezones,settings-defaults,wedding-info,wedding-meta}.ts`, `app/error.tsx`, `supabase/seed.sql`, `documentation/*`. **Modified:** `proxy.ts`, `next.config.mjs`, `schema.sql`, and the RSVP/vendor/settings/layout/invite files.

---

### Phase 8 — Seating Chart & Venue Entry ✅

> End-to-end table management for admins, and seamless seat finding for guests arriving at the venue.
>
> **Design decisions taken:** assignments are **per-person** (primary guest *and* each
> party member, via the polymorphic `seat_assignments` table); the venue QR shows the
> **full** seating list rather than an own-seat-only lookup.

#### 1. Admin: Seating Board (`/admin/seating`) ✅
- **Drag-and-drop board** — a "To be seated" pool (grouped and colour-coded by party) beside a grid of table cards, so the whole room is visible at once. Drag an individual *or* a whole party header; drag between tables or back to the pool to unseat. Tap-a-guest-then-a-table fallback on touch devices.
- **Capacity enforced** client-side (full tables refuse the drop) *and* re-checked server-side in `assignSeat`; all moves optimistic with revert-on-error.
- **Table CRUD** in a collapsible "Manage tables" panel (name, capacity, live occupancy), plus **drag-to-reorder** table cards persisting `sort_order`.
- **RSVP status flags** — the board loads *all* active guests and flags `no RSVP` / `not attending` (a member inherits the primary's decline/pending). Anyone seated who later declines is flagged on the seat, on the table (`⚠ n`), and in a toolbar warning. Multi-select status filters over the pool.
- **Export:** CSV of the chart, plus a printable **traditional seating chart** at `/seating-chart` (admin-only, own auth check, print/save-as-PDF).

#### 2. Guest: Individual Seat Finder (Personal QR) ✅
- The RSVP confirmation and already-responded screens show the guest **their own table** — a single "Your Table" when the attending party shares one, otherwise a per-person list.
- Gated behind an admin **visibility toggle** (`seating_visible`) so tentative seating is never revealed early.

#### 3. Guest: Global Seat Finder (Venue QR) ✅
- Public, mobile-first `/seating` route — **server-rendered via the service-role client** (no anon DB access), `force-dynamic`, `noindex`.
- **"Venue QR"** generator on the board produces a downloadable PNG for the entrance sign.
- Searchable directory grouped by table; exposes **only names + table** (never email/phone/dietary/notes).

---

### Phase T — Automated Testing Suite 🔄 (in progress)

> **Cross-cutting / ongoing.** A layered suite so setup correctness, features, and the
> security work can be verified repeatably — locally, in CI, and against a live deploy.
> Organized into the two tiers the site is actually operated in: **(1) Bootstrap** —
> "is a fresh deployment correctly stood up?" (wraps the `seed.sql` / `verify.sql`
> scripts) — and **(2) Live / Feature** — "does the running site behave correctly?".
>
> **Status:** Vitest set up; **Tier 2a unit (35 tests) green**; **Tier 2b security
> verified green against the live server** (401s, headers, anon-can't-read-vendors);
> Tier 1 bootstrap harness in place (seed-JSON runs everywhere, schema-health gated on
> a test DB); **CI** (`.github/workflows/test.yml`) runs lint + tests + build. Pure
> logic was extracted to `lib/timezones.ts` and `lib/guest-name.ts` for testability.
> **Remaining:** Playwright E2E (2c) + post-deploy smoke (2d), and the two token-based
> RSVP security cases (need a seeded token). How-to: `wedding-website/tests/README.md`.
>
> 💡 **Gotcha discovered while building this:** the app-URL env var is `TEST_BASE_URL`,
> not `BASE_URL` — Vite reserves `BASE_URL` and rewrites `process.env.BASE_URL` to `"/"`,
> so a var named `BASE_URL` silently never reaches a test. And env-gate at **runtime**
> (`ctx.skip()`), not `describe.skipIf` (evaluated too early to see per-run env).
>
> 💡 **Concept — the test pyramid:** many fast **unit** tests over pure logic, fewer
> **integration** tests over the DB/setup scripts, and a small number of slow **E2E**
> browser tests over full user journeys. Push assertions as far down the pyramid as
> possible; reserve E2E for things only a real browser can prove.

#### Tooling
- **Vitest** — unit/integration runner (TS-native, fast).
- **Playwright** — end-to-end browser tests (RSVP flows, admin login) + header/status assertions.
- **Node harness** — runs the SQL scripts (`verify.sql`, `seed.sql`) via the service-role key and asserts the results.
- **GitHub Actions** — unit + bootstrap + security on every push; E2E against a preview deploy.
- `package.json` scripts: `test`, `test:unit`, `test:bootstrap`, `test:security`, `test:e2e`.
- Use a **dedicated test Supabase project** (never the live wedding DB) for anything that writes data; seed it fresh per run.

#### Tier 1 — Bootstrap / Setup tests ("is the site correctly provisioned?")
Turns the existing SQL scripts into automated assertions.
- **Schema health** — run `supabase/verify.sql` via the harness; **fail the suite on any non-PASS** row. (The automated form of the manual check.)
- **Seed integrity** — run `supabase/seed.sql` against a fresh test DB; assert every expected `wedding_info` section exists and each JSON blob parses.
- **Idempotency** — run the `schema.sql` index block + `seed.sql` **twice**; assert no errors and no duplicate rows (proves `IF NOT EXISTS` / `ON CONFLICT DO NOTHING`).
- **Env presence** — assert the four required env vars are set and `SUPABASE_SERVICE_ROLE_KEY` is not a `NEXT_PUBLIC_*` var.
- **Storage** — assert the `wedding-photos` bucket exists and is public.

#### Tier 2 — Live / Feature / Post-deploy tests ("does the running site work?")

**2a. Unit (pure logic, no DB):**
- `zonedWallClockToUtc` — known date/zone → known UTC instant, including a DST case.
- `buildGuestNameString` — solo / 2 / 3 / 5+ / mixed named+unnamed permutations.
- `lib/safe-url` — `https:` passes; `javascript:` / `http:` / malformed rejected; map-embed host allowlist.
- `lib/wedding-info` `parseJsonSection` — valid JSON merges over defaults; invalid/empty falls back.
- `lib/rate-limit` — Nth request in a window is limited; window resets.
- `lib/settings-defaults` — keys match what consumers destructure.

**2b. Security (regression guard for the Phase 7.5 hardening):**
- Anonymous `GET /api/vendor-runsheet` and `/api/invite/test` → **401**.
- Anonymous REST read of `vendors` (anon key) → **0 rows**.
- RSVP submit with a foreign `member.id` → rejected (**IDOR** guard).
- RSVP submit exceeding `party_size` → capped.
- Response headers include CSP, `X-Frame-Options`, HSTS, etc.

**2c. Feature E2E (Playwright, against a seeded test deploy):**
- Guest RSVP: `/rsvp/<token>` → accept, set party members, submit → confirmation shows; admin reflects it.
- Deadline: expired token can decline but not accept.
- Vendor RSVP: `/vendor-rsvp/<token>` → submit staff/meals → admin + run-sheet reflect it.
- Admin: login, guest add/edit/delete, CSV import/export round-trip, settings save→reload persists.
- Invite image routes return valid images for a real token.

**2d. Post-deploy smoke (against the production/preview URL):**
- `/`, `/login`, and a sample `/rsvp/<token>` return 200 and render key content.
- Security headers present on the live origin.
- *(Optional)* Lighthouse CI budget — ties into Phase 9.

#### Suggested layout
```
wedding-website/
├─ tests/
│  ├─ unit/        # Vitest — lib/ helpers
│  ├─ bootstrap/   # harness: runs verify.sql / seed.sql + asserts
│  ├─ security/    # anon / IDOR / headers assertions
│  └─ e2e/         # Playwright specs
├─ vitest.config.ts
└─ playwright.config.ts
```

#### Definition of done
- `npm test` runs unit + bootstrap + security green against a test DB.
- Playwright E2E green against a seeded preview deploy.
- CI runs the suite on every PR; E2E on preview deploys.
- Coverage focus is the costly-to-regress paths: auth/IDOR/`party_size`, the timezone math, and the setup scripts.

---

### Phase 9 — Ceremony Attendance & Gallery ✅

> Two guest-facing refinements shipped after Phase 8.

#### 1. Ceremony attendance ✅
- **Schema §13:** `guests.attending_ceremony BOOLEAN` (idempotent migration). `NULL` = not asked / legacy (**counted as attending**, so existing totals don't drop), `TRUE` = ceremony, `FALSE` = reception only. `verify.sql` check #7 now expects 5 guest columns.
- **RSVP:** "Will you be attending the ceremony?" — shown only to guests who are **attending** *and* **ceremony-invited**; a **whole-party** answer defaulting to yes. Question, hint, and both option labels are editable in Settings → RSVP Page.
- **Admin:** a **Ceremony headcount** stat on the dashboard and guest management (attending heads of ceremony-invited parties that didn't opt out); the guest-list Ceremony column shows **"Reception only"**; an override checkbox in the guest edit modal.
- **RSVP page polish:** tighter heading→text→button spacing, compact secondary ceremony buttons, and unified button typography (body font, `--text-sm`, weight 500).

#### 2. Gallery carousel ✅
- Replaced the masonry grid with an **expanding-strip carousel** (`app/components/GalleryCarousel.tsx`): equal-width photos in one row; hovering expands one to its **measured natural aspect ratio** (so it shows uncropped) and compresses the rest aside. Click still opens the lightbox; touch screens get a scroll-snap fallback.
- **Hard cap of 20 photos** (`GALLERY_MAX`) with a live `N / 20` count, a recommended-count note, the Add tile hidden at the cap, and over-limit batches trimmed.

---

### Phase 10 — v1 Launch (Pre-Invite) 🔲

> **Scope is frozen for v1: verify what exists, don't add features.** The owner's
> own wedding is the v1 user and invitations go out shortly, so anything printed
> is effectively permanent.

**Blocking — before generating any printed invite**

The invite QR encodes `new URL(request.url).origin` — whatever domain the admin
was browsing when the image was generated. Generate invites from the
`.vercel.app` domain and every printed card points there forever; reprinting
isn't an option once they're posted. So: **connect the custom domain first**,
set `NEXT_PUBLIC_SITE_URL` to it, then generate and scan one test invite on a
real phone.

**Live smoke test.** Several features shipped in quick succession and have never
been exercised on the real deployment: bulk invite export (briefly broken by
rate limiting), guest-recognition cookie, declined-guest gating, Add to
Calendar, and the seating chart / venue QR.

**Quality pass.** Cross-browser (Safari, Firefox — E2E only runs Chromium) and
Lighthouse #2.

**Operational.** A Supabase backup before invites go out, since the guest list
becomes irreplaceable once RSVPs arrive; and `verify.sql` green against prod.

See `plans/task.md` → Phase 10 for the itemised checklist.

#### Deferred out of v1
- **Guest-facing email invitations (Resend)** — invites are being sent by hand.
  A narrower version may return later: **admin alert emails** for site errors or
  RSVP notifications, not guest mail.
- **Travel & Accommodations** — not needed for this venue; moved to the resale
  backlog.

---

## User Review Required

> [!IMPORTANT]
> **Domain Name:** Do you have a custom domain in mind? (e.g., `janeandjohn2026.com`). Vercel provides free `*.vercel.app` subdomains, but a custom domain makes the QR codes and invitations look much more polished.

> [!TIP]
> ~~**Seating Chart Privacy:** full list vs. own-seat-only for the Global Venue QR?~~
> **Resolved (Phase 8):** the **full list** (traditional approach). `/seating` shows every
> table and its guests with client-side name search. Only names + table are exposed, and
> the page is `noindex`. Guests also see their own table on their RSVP confirmation once
> the admin enables the `seating_visible` toggle.

---

## Verification Plan

### Automated Tests
- Test table assignment constraints (preventing over-filling tables).
- Verify Global Seat Finder search correctly matches names.
- Verify Vendor meals do not leak into Guest RSVP totals.
- Verify invite editor saves/loads positions correctly across page refresh.
- Verify the ceremony headcount counts only attending, ceremony-invited parties that
  didn't opt out — and that legacy `NULL` rows still count as attending.
- _Covered by unit tests today:_ RSVP-status derivation (`lib/seating-status.ts`),
  invite guest-name formatting, timezone conversion, settings-defaults shape.

### Manual Verification
- Open the Invite Editor, drag text layers, save, then generate an actual invite image to confirm positions match.
- Generate the Venue Entry QR, scan it on a physical phone, and test searching for a guest.
- Log into Admin, create tables, assign guests, and generate the export.
- Create a vendor, access the vendor RSVP link, submit staff count, and verify the admin dashboard updates correctly.
- RSVP as a ceremony-invited guest, choose **Reception only**, and confirm the guest list shows it and the Ceremony headcount drops accordingly.
- Enable **"Guests can see seats"** and confirm the guest's table appears on their RSVP confirmation (and is hidden when the toggle is off).
- Run the **final Lighthouse audit**.

---

## Phased Delivery Timeline

| Phase | Status | Milestone |
|:------|:-------|:----------|
| **Phase 1-5** | ✅ Done | Core site, RSVP, Admin, Settings, Security, Performance ([archive](file:///Users/quicksilver/Documents/Dev/AntiGravity/WeddingWebsite/plans/phases_1_to_5_archive.md)) |
| **Phase 6** | ✅ Done | **Settings dropdown + Invite Editor v2 (dynamic text layers)** |
| **Phase 7** | ✅ Done | **Vendor Management, RSVP Flow, Form Settings, PDF Run-Sheet** |
| **Phase 7.5** | ✅ Done | **Security hardening, configurable time zone, quality cleanups, de-brand for resale + docs** |
| **Phase 8** | ✅ Done | **Seating** — drag-and-drop board (per-person, capacity, RSVP flags), guest-management + CSV seating, printable chart, personal seat + visibility toggle, public venue finder & QR |
| **Phase 9** | ✅ Done | **Ceremony attendance** (RSVP question, headcount stat, admin override) **+ gallery carousel** with a 20-photo cap |
| **Phase T** | 🔄 In progress | **Automated Testing Suite** — unit (46 ✅) + bootstrap (seed/verify) + security (✅ vs live) + CI done; E2E (Playwright + test project) pending |
| **Phase 10** | 🔲 Planned | **v1 Launch (Pre-Invite)** — verify against the live site; custom domain is blocking for printed invites |
| **🎯 Wedding** | **October 10, 2026** | **🎉** |
