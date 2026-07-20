# Implementation Plan: Bulk Guest Import & Automated Image Invites (Revised)

> Last updated after Phase 5 completion — July 19, 2026.  
> *Replaces the original draft plan.*

---

## Goal

1. **Phase 1** ✅ **COMPLETE** — Enhanced CSV import with member support, template download, `printed_invite` flag across all entry points.
2. **Phase 2** ✅ **COMPLETE** — Settings expansion: gifting (token-gated), RSVP content control, invite template config.
3. **Phase 3** ✅ **COMPLETE** — Per-guest image generation API (P1 + P2), printed vs digital format, invite preview modal, download per-guest, download all invites, guest arrival time on invites.
4. **Phase 4** ✅ **COMPLETE** — RSVP expiry column, multi-selection & bulk delete, ZIP download, print-ready PDF.
5. **Phase 5** ✅ **COMPLETE** — Search/filter bar, compact/expanded view toggle, summary stats bar.
6. **Phase 6** 🔲 Not started — UI polish & design refresh (admin, landing page, invites, mobile).

---

## Resolved Design Decisions

| # | Decision | Resolution |
|---|----------|-----------|
| Q1 | Name cap on large parties | **Resolved:** Cap at 4 names, then "& N others" (implemented in `buildGuestNameString`) |
| Q2 | Page 2 for partially-named parties | **Yes** — generate with "Guest 1", "Guest 2" placeholder rows for unnamed slots |
| Q3 | QR code destination unification | **Yes** — both the admin QR Code modal and the invite image QR use `/rsvp/[token]` |
| Q4 | Digital invite dimensions | **Resolved:** Fixed at 1080×1920 (9:16 portrait) for digital invites |
| Q5 | Invite time for non-ceremony guests | **Resolved:** Cocktail hour time (not reception). Ceremony guests see guest arrival time. |
| Q6 | Gifting section on homepage | **Resolved:** Show on homepage only when a valid `?t=` token is present (token-gated). Also on RSVP confirmation screen. |

---

## What Is Already Done

| Feature | Status |
|---------|--------|
| `papaparse` installed | ✅ Done |
| CSV Export button | ✅ Done |
| CSV Import (basic — primary guest only) | ✅ Done |
| Token generation on import | ✅ Done |
| QR Code modal per guest | ✅ Done |
| Named guest members table (`guest_members`) with soft-delete | ✅ Done |
| `ceremony_invited` boolean flag + admin toggle | ✅ Done |
| **Phase 1:** Download Template button | ✅ Done |
| **Phase 1:** CSV import parses members (up to 8 pairs) | ✅ Done |
| **Phase 1:** CSV import parses `printed_invite`, `rsvp_deadline` | ✅ Done |
| **Phase 1:** `importGuests` — per-row insert with member insertion | ✅ Done |
| **Phase 1:** `importGuests` — partial failure isolation (errors per row, not full abort) | ✅ Done |
| **Phase 1:** `printed_invite` column — `supabase/schema.sql` migration | ✅ Done |
| **Phase 1:** `printed_invite` — `lib/database.types.ts` Row/Insert/Update | ✅ Done |
| **Phase 1:** `printed_invite` — Add Guest modal checkbox | ✅ Done |
| **Phase 1:** `printed_invite` — Edit Guest modal checkbox (pre-populated) | ✅ Done |
| **Phase 1:** `addGuest` action reads + saves `printed_invite` | ✅ Done |
| **Phase 1:** `updateGuest` action accepts + saves `printed_invite` | ✅ Done |
| **Phase 2a:** `wedding_info.gifting` section (JSON: visible, heading, message, paymentLink) | ✅ Done |
| **Phase 2a:** Gifting section in `SettingsForm.tsx` with visibility toggle, heading, textarea, payment link | ✅ Done |
| **Phase 2a:** Homepage: token-gated gifting section rendered only when `isInvitedGuest = true` | ✅ Done |
| **Phase 2a:** RSVP confirmation screen: gifting card shown below "Thank You" | ✅ Done |
| **Phase 2a:** Gifting data excluded from client bundle for public visitors (server-side security gate) | ✅ Done |
| **Phase 2b:** `wedding_info.rsvp_content` section (JSON: all text blocks) | ✅ Done |
| **Phase 2b:** RSVP Page Content section in `SettingsForm.tsx` (greeting, labels, placeholder, thank-you, submit) | ✅ Done |
| **Phase 2b:** `RSVPClient.tsx` uses `rc.*` configurable strings with `{name}` template substitution | ✅ Done |
| **Phase 2c:** `wedding_info.invite_template` section (JSON: positions, sizes, colors, image URLs) | ✅ Done |
| **Phase 2c:** Invite Template section in `SettingsForm.tsx` (page1/page2 image upload, all layout fields) | ✅ Done |
| **Phase 3:** `app/api/invite/utils.ts` — shared utilities (font loading, config fetch, QR gen, name builder, dimensions) | ✅ Done |
| **Phase 3:** `app/api/invite/[token]/p1/route.tsx` — Page 1 image generation (couple names, date, venue, time, guest name, RSVP deadline) | ✅ Done |
| **Phase 3:** `app/api/invite/[token]/p2/route.tsx` — Page 2 image generation (guest name, party members, QR code, gifting info) | ✅ Done |
| **Phase 3:** Invite time logic — ceremony guests see guest arrival time, non-ceremony guests see cocktail hour | ✅ Done |
| **Phase 3:** Guest arrival time field in Settings (separate from ceremony start time) | ✅ Done |
| **Phase 3:** Printed vs digital dimensions (1500×2100 print, 1080×1920 digital) | ✅ Done |
| **Phase 3:** Guest name string builder with cap at 4 names + "& N others" | ✅ Done |
| **Phase 3:** Invite preview modal in GuestManager (page toggle, preview image) | ✅ Done |
| **Phase 3:** Per-guest download (single page or both pages) | ✅ Done |
| **Phase 3:** Gifting & registry info rendered on Page 2 with per-line formatting | ✅ Done |
| **Phase 4 (partial):** Download All Invites button (sequential fetch, no ZIP) | ✅ Done |
| **Phase 4a:** RSVP expiry column in guest table with expired/upcoming highlighting | ✅ Done |
| **Phase 4b:** Multi-selection checkboxes + bulk action toolbar + bulk delete with progress | ✅ Done |
| **Phase 4b:** Selection-scoped ZIP download and Print PDF in bulk action toolbar | ✅ Done |
| **Phase 4c:** ZIP download via `jszip` (replaces individual file downloads) | ✅ Done |
| **Phase 4d:** Print-ready PDF via `pdf-lib` (5×7 duplex-collated, filtered to `printed_invite` guests) | ✅ Done |
| **Phase 5a:** Search & filter bar (text search + status/ceremony/printed dropdowns + clear filters) | ✅ Done |
| **Phase 5b:** Compact / expanded view toggle (persisted in `localStorage`) | ✅ Done |
| **Phase 5c:** Summary stats bar (Total Guests / Attending / Declined / Pending / Total Heads) | ✅ Done |
| **Feature:** Guest tag field (`tag` column) — add/edit/import/export/filter + pill badge display | ✅ Done |
| **Feature:** Collapsible admin sidebar (`AdminSidebar.tsx`) — icon mode, localStorage persist, active links | ✅ Done |
| **Feature:** Guest table layout optimization — full-width, tighter padding, horizontal scroll, compact buttons | ✅ Done |

---

## Phase 1: Enhanced CSV Import with Member Support

### Import File Format

**Decision: CSV with dynamic member columns.** Pre-allocate up to 8 member pairs in the template. Unused columns are left blank and skipped on import.

**Proposed CSV column order:**
```
first_name, last_name, email, party_size, ceremony_invited, printed_invite, rsvp_deadline,
member_1_first_name, member_1_last_name,
member_2_first_name, member_2_last_name,
member_3_first_name, member_3_last_name,
member_4_first_name, member_4_last_name,
member_5_first_name, member_5_last_name,
member_6_first_name, member_6_last_name,
member_7_first_name, member_7_last_name,
member_8_first_name, member_8_last_name
```

> A `party_size` of 3 with 2 named members = 2 member column pairs filled in, 6 blank. Blank pairs are skipped.

> [!IMPORTANT]
> **CSV ↔ Manual Form parity rule:** Every field available in the manual "Add Guest" modal must also be present as a column in the CSV template and handled in the `importGuests` action. Any time a new field is added to the manual form in the future, the CSV template, import parser, and example rows must be updated at the same time. This is a maintenance contract — do not let the two get out of sync.
>
> **Current field parity checklist:**
> | Field | Manual Form | CSV Template |
> |-------|------------|-------------|
> | `first_name` | ✅ | ✅ |
> | `last_name` | ✅ | ✅ |
> | `email` | ✅ | ✅ |
> | `party_size` | ✅ | ✅ |
> | `ceremony_invited` | ✅ | ✅ |
> | `printed_invite` | ✅ | ✅ |
> | `rsvp_deadline` (`token_expires_at`) | ✅ | ✅ |
> | Named party members | ✅ | ✅ |

### Files Changed ✅

#### [DONE] `app/admin/guests/GuestManager.tsx`

- ✅ **"Download Template"** button added — downloads `guest_import_template.csv` with all 23 columns + 2 example rows.
- ✅ **Import CSV parser** updated — reads `printed_invite`, `rsvp_deadline`, and up to 8 `member_N_first/last_name` column pairs per row.

#### [DONE] `app/admin/guests/actions.ts`

- ✅ `importGuests` — per-row insert loop (not bulk); inserts members into `guest_members` after each guest; partial failure isolation with per-row error messages.
- ✅ `addGuest` — reads and saves `printed_invite` from form data.
- ✅ `updateGuest` — accepts and saves `printed_invite`.

#### [DONE] `lib/database.types.ts`

- ✅ `printed_invite: boolean` added to guests Row, Insert, Update.

#### [DONE] `supabase/schema.sql`

- ✅ Migration added: `ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS printed_invite BOOLEAN DEFAULT FALSE;`
- ✅ Run in Supabase dashboard — confirmed by user.

---

## Phase 2: Settings Expansion

### 2a: Gifting Information Section

A new **"Gifting & Registry"** section visible on the RSVP confirmation page (and optionally the homepage) allowing the admin to configure bank/payment details for wedding gifts.

**Content to configure:**
- Section visibility toggle (show/hide on RSVP page)
- Section heading (e.g., "Gifts & Registry")
- Free-form rich text/textarea for the gifting message (e.g., bank account number, payment app handle, or a note about a gift registry)
- Optional: a "Pay Now" button URL (e.g., a payment link)

**Visibility rules:**
- **Homepage** (`/`):
  - Shown when a valid `?t=[token]` is present (i.e., the guest arrived via their personalised link).
  - Hidden when no token is present (public/anonymous visitors see no gifting info).
- **RSVP confirmation screen:** Always shown to the guest after they submit their response (they are already tokenised).

This reuses the existing pattern — the homepage already fetches the guest record when `?t=` is present and uses it to personalise content (hide/show ceremony details, etc.). The gifting section simply becomes another token-gated block.

#### [MODIFY] `app/admin/settings/SettingsForm.tsx`

- Add a "Gifting & Registry" section with:
  - Visibility toggle checkbox
  - Section heading input
  - Textarea for gifting message / bank details (supports multi-line)
  - Optional "Payment Link" URL input
- Store under `wedding_info` section key: `gifting`

#### [MODIFY] `app/rsvp/[token]/RSVPClient.tsx`

- After the RSVP confirmation ("Thank You!") screen, conditionally show the gifting section if `is_visible = true`.
- Display the heading, message, and optional payment link button.

#### [MODIFY] `app/rsvp/[token]/page.tsx`

- Fetch the `gifting` info row and pass to `RSVPClient`.

> [!IMPORTANT]
> **Security verification required during implementation:**
> The gifting section contains sensitive information (bank account details, payment links).
> Two layers of protection must be confirmed before shipping:
>
> 1. **Server-side rendering gate** — The homepage is a Next.js Server Component. When no `?t=` token is present, the server never fetches or renders the gifting content, so it is literally absent from the HTML sent to the browser. A public visitor cannot find it via "Inspect Element" or the network tab because it was never included in the response. This is **not** a CSS `display:none` hide — the content does not exist in the DOM.
>
> 2. **Supabase RLS policy** — The `wedding_info` table must have an RLS policy that blocks reads by the `anon` role. The Supabase anon key is publicly visible in the browser (required for client-side operations), so a technically sophisticated visitor could attempt to query the table directly via the Supabase REST API. Verify that the `wedding_info` policy is `TO authenticated` only (not `TO public` or `TO anon`). If it is currently open, add a restrictive policy before the gifting data is stored.

---

### 2b: Full RSVP Page Content Control from Settings

Currently some text on the RSVP page is hardcoded. Move all user-facing copy to Settings.

**Content blocks to make configurable:**
- RSVP page intro/greeting text (currently hardcoded as "Hello [name], please let us know if you can make it!")
- "Joyfully Accept" / "Regretfully Decline" button labels
- Message placeholder text (currently "Leave a note or song request...")
- RSVP confirmation/thank-you message text
- RSVP expired message (partially done — confirm this is fully configurable)

#### [MODIFY] `app/admin/settings/SettingsForm.tsx`

- Add an **"RSVP Page Content"** section with inputs for each of the above text blocks.
- Store under `wedding_info` section key: `rsvp_content` (as JSON in the `content` column).

#### [MODIFY] `app/rsvp/[token]/page.tsx` + `RSVPClient.tsx`

- Fetch `rsvp_content` and pass values to `RSVPClient` as props.
- Replace hardcoded strings with the fetched values (falling back to current defaults if not set).

---

### 2c: Invite Template Configuration

#### [MODIFY] `app/admin/settings/SettingsForm.tsx`

Add an **"Invitation Template"** section with:

- **Page 1 background image upload** — portrait, recommended 5×7 in / 1500×2100px at 300 dpi for print.
- **Page 2 background image upload** (optional — for the back/members page).
- **Guest Name Position** — X%, Y% (percentage-based so config stays valid if image size changes).
- **Guest Name Font Size** — px.
- **Guest Name Color** — hex input.
- **QR Code Position** — X%, Y%.
- **QR Code Size** — px.
- **Member List Position (Page 2)** — X%, Y% start coordinates.
- **Hint text** in the UI: "Recommended image size: 1500×2100px (5×7 in at 300 dpi) for printed invites."

#### [MODIFY] `app/admin/settings/actions.ts`

- Save template config to `wedding_info` under section key `invite_template` as JSON.

---

## Phase 3: Image Generation API & Per-Guest Invite Preview ✅ COMPLETE

### Printed vs. Digital Invite Flag ✅ Done (Phase 1)

A new boolean column `printed_invite` on the `guests` table distinguishes guests who will receive a **physical printed invite** (5×7 format) from those who will only receive a **digital invite** (flexible format for WhatsApp).

#### [DONE] `supabase/schema.sql`

- ✅ `ALTER TABLE public.guests ADD COLUMN IF NOT EXISTS printed_invite BOOLEAN DEFAULT FALSE;`

#### [DONE] `lib/database.types.ts`

- ✅ `printed_invite: boolean` in Row, `printed_invite?: boolean` in Insert and Update.

#### [DONE] `app/admin/guests/GuestManager.tsx`

- ✅ Printed invite checkbox in Add Guest and Edit Guest modals.

#### [DONE] `app/admin/guests/actions.ts`

- ✅ `printed_invite` in `addGuest`, `updateGuest`, and `importGuests`.

---

### Invite Dimensions ✅ Resolved

| Invite Type | Dimensions | Notes |
|-------------|-----------|-------|
| **Printed** (`printed_invite = true`) | **1500 × 2100 px** | 5×7 in at 300 dpi — fixed ratio, for download and printing |
| **Digital** (`printed_invite = false`) | **1080 × 1920 px** | 9:16 portrait — optimised for WhatsApp/mobile sharing |

---

### Two-Page Invite Design ✅ Implemented

- **Page 1 (front):** Background image + couple names + date + venue + time + guest name + "reception to follow" (ceremony guests only) + RSVP deadline.
- **Page 2 (back):** Background image + primary guest name + party member list (named or "Guest N" placeholders) + QR code linking to `/rsvp/[token]` + RSVP deadline + gifting/registry info.

**Guest name string logic for Page 1 (implemented in `buildGuestNameString`):**

| Scenario | Text shown |
|----------|-----------|
| All members named (≤4) | "Joshua, Sasha & Amanda" |
| All members named (>4) | "Joshua, Sasha, Amanda & 2 others" |
| Some members unnamed | "Joshua Smith & Guest" or "Joshua, Sasha & 2 Guests" |
| Solo guest | "Joshua Smith" |

**Invite time logic (implemented in P1 route):**

| Guest type | Time shown on invite |
|------------|---------------------|
| `ceremony_invited = true` | Guest arrival time from settings (falls back to ceremony time) |
| `ceremony_invited = false` | Cocktail hour time from settings |

**QR code destination:** `/rsvp/[token]` — unified across admin QR modal and invite images.

**RSVP deadline on invite:** If the guest has a `token_expires_at` date set, "RSVP by [date]" is shown on both Page 1 and Page 2.

---

### Files Changed ✅

#### [DONE — NEW] `app/api/invite/utils.ts`

- ✅ Shared utilities: font loading + caching, background image caching, `fetchWeddingConfig()`, `fetchGuestByToken()`, `buildGuestNameString()`, `generateQrDataUrl()`, `getInviteDimensions()`, `formatDeadline()`.
- ✅ `WeddingConfig` includes: partner names, date, ceremony/cocktail/reception/arrival times, venue, template config, gifting config.

#### [DONE — NEW] `app/api/invite/[token]/p1/route.tsx`

- ✅ App Router route returning `ImageResponse` from `next/og`.
- ✅ Fetches guest + members + template config in parallel.
- ✅ Checks `printed_invite` flag → uses print or digital dimensions.
- ✅ Renders: background, couple names, ampersand, "invite {guestName} to celebrate", date, venue, time (arrival or cocktail), "reception to follow" (ceremony only), RSVP deadline.
- ✅ `export const runtime = 'nodejs'`.

#### [DONE — NEW] `app/api/invite/[token]/p2/route.tsx`

- ✅ Uses Page 2 background (falls back to Page 1).
- ✅ Primary guest name + party member list + QR code + "scan to rsvp" + RSVP deadline.
- ✅ Gifting section: heading + message (per-line rendering) + payment link details.
- ✅ Respects `printed_invite` for dimensions.

#### [DONE — MODIFIED] `app/admin/guests/GuestManager.tsx`

- ✅ "🎨 Invite" button per guest row → opens invite preview modal.
- ✅ Invite preview modal: Page 1/2 toggle, preview image, "Download Page N" button, "Download Both Pages" button.
- ✅ "🎨 Download All Invites" button in toolbar — sequential download of all guests' P1 + P2.

#### [DONE — MODIFIED] `app/admin/settings/SettingsForm.tsx`

- ✅ "Guest Arrival Time" input field under Ceremony section (used on invites for ceremony guests).

#### [DONE — MODIFIED] `app/admin/settings/actions.ts`

- ✅ Saves `arrivalTime` in the ceremony section JSON.

#### [DONE — MODIFIED] `app/api/invite/utils.ts`

- ✅ `fetchWeddingConfig()` reads `cocktailTime` and `guestArrivalTime` (falls back to ceremony time).

---

## Phase 4: Bulk Actions & Enhanced Guest Table — ✅ COMPLETE

This phase introduces multi-selection to the guest table and uses it for both bulk deletion and bulk invite downloads. It also surfaces the RSVP expiry date directly in the table view.

### 4a: Expiry Date Column in Guest Table — ✅ DONE

Currently `token_expires_at` (the RSVP deadline) is only visible inside the Edit modal. It should be a visible column in the main table so the admin can see deadlines at a glance.

#### [MODIFY] `app/admin/guests/GuestManager.tsx`

- Add an **"RSVP By"** column to the guest table (between "RSVP'd At" and "Actions").
- Show the formatted deadline date (`token_expires_at`) if set, otherwise show `—`.
- Highlight past deadlines in a muted red/amber to make expired invites obvious.

---

### 4b: Multi-Selection & Bulk Actions — ✅ DONE

The checkbox column built for bulk download (below) also powers bulk delete, selection-scoped ZIP download, and selection-scoped PDF generation.

**Selection UX:**
1. **Checkbox column** — leftmost column in the guest table.
2. **"Select All"** checkbox in the `<th>` selects/deselects all currently visible rows.
3. When ≥1 guest is selected, a **bulk action toolbar** appears above the table (or as a floating bar at the bottom of the viewport).
4. Toolbar shows: **"Delete Selected (N)"** and **"Download Invites (N)"** buttons.

**Bulk Delete:**
- Clicking "Delete Selected (N)" shows an inline confirmation (same pattern as single delete).
- Calls `deleteGuest` for each selected ID sequentially (or a new `bulkDeleteGuests` server action for efficiency).
- Optimistically removes deleted guests from local state immediately.
- Progress shown: "Deleting 3 of 5…"

#### [MODIFY] `app/admin/guests/GuestManager.tsx`

- `selectedIds: Set<string>` state.
- Checkbox column and "Select All" in header.
- Bulk action toolbar rendered when `selectedIds.size > 0`.
- `handleBulkDelete()` — sequential delete loop with progress tracking.
- Deselect all after bulk action completes.

#### [MODIFY] `app/admin/guests/actions.ts`

- Optional: add `bulkDeleteGuests(ids: string[])` server action to delete multiple guests in one call if performance warrants it.

---

### 4c: Bulk Invite Download (ZIP) — ✅ DONE

*(Was the original Phase 4 — now a sub-section)*

> **Current state:** A "Download All Invites" button exists in the toolbar but downloads files individually (sequential fetch + browser download per file). This phase would upgrade it to use `jszip` for a single ZIP download.

- "Download Invites (N)" in the bulk toolbar triggers the invite generation + ZIP flow.
- Fetch loop + `jszip` bundling:
  ```ts
  for (const guest of selectedGuests) {
    const p1 = await fetch(`/api/invite/${guest.invite_token}/p1`).then(r => r.blob());
    zip.file(`${guest.last_name}-p1.png`, p1);
    if (guest.party_size > 1) {
      const p2 = await fetch(`/api/invite/${guest.invite_token}/p2`).then(r => r.blob());
      zip.file(`${guest.last_name}-p2.png`, p2);
    }
  }
  const content = await zip.generateAsync({ type: 'blob' });
  // trigger download as invites_[YYYY-MM-DD].zip
  ```
- Progress state: `generatingProgress: { current: number, total: number } | null` shown as "Generating invite 2 of 7…"

### New Dependency

- `jszip` — ZIP bundling (`npm install jszip @types/jszip`)

---

### 4d: Print-Ready PDF (Collated for Printing)

A separate **"🖨️ Print-Ready PDF"** button that generates a single multi-page PDF containing only guests flagged with `printed_invite = true`. Pages are collated in duplex order (front/back per guest) so the document can be sent directly to a print shop.

**Page ordering (duplex-ready):**
```
Page 1:  Guest A — Front (P1)
Page 2:  Guest A — Back  (P2)
Page 3:  Guest B — Front (P1)
Page 4:  Guest B — Back  (P2)
...
```

**Page dimensions:** 5×7 inches (360×504 PDF points). The printed invite images are 1500×2100px at 300 DPI which maps exactly to 5×7 inches — no scaling or quality loss.

**Implementation:**
- Client-side using `pdf-lib` (~200KB, zero sub-dependencies)
- Filter `guests` where `printed_invite === true`
- For each guest, fetch P1 and P2 as PNG blobs from existing API endpoints
- Embed each PNG as a full-bleed page in the PDF
- Trigger download as `printed_invites_[YYYY-MM-DD].pdf`
- Progress indicator: "Building PDF: 3 of 12…"

#### [MODIFY] `app/admin/guests/GuestManager.tsx`

- Add **"🖨️ Print-Ready PDF"** button in the toolbar (next to "Download All Invites").
- Only enabled when at least one guest has `printed_invite = true`.
- Disabled with progress text while generating.
- Uses `pdf-lib` to assemble the PDF client-side.

#### New Dependency

- `pdf-lib` — PDF creation (`npm install pdf-lib`)

> [!NOTE]
> The "Download All Invites" button remains unchanged — it downloads individual PNGs for **all** guests (both printed and digital). The Print-Ready PDF is specifically for the subset flagged for physical printing.

---

## Phase 5: Guest Management UX Improvements — ✅ COMPLETE

> 🎨 **Cosmetic — ~~implement last~~ DONE.** All features implemented July 19, 2026.

~~As the guest list grows, the full table becomes cumbersome to navigate.~~ Search/filter, compact view, and summary stats are now live.

### 5a: Search & Filter Bar — ✅ DONE

#### [MODIFY] `app/admin/guests/GuestManager.tsx`

- **Search input** — filter visible rows by guest name in real time (client-side, no server round-trip).
- **Status filter** — dropdown to show All / Pending / Attending / Declined.
- **Ceremony filter** — toggle to show only ceremony guests or reception-only guests.
- **Printed invite filter** — toggle to show only guests flagged for printed invites.
- Filter state is local (resets on page refresh — no persistence needed).

---

### 5b: Compact / Expanded View Toggle — ✅ DONE

#### [MODIFY] `app/admin/guests/GuestManager.tsx`

- A **view toggle** in the toolbar (e.g., grid icon / list icon) switches between:
  - **Expanded view** (current): all columns visible, expandable member rows.
  - **Compact view**: fewer columns (Name, Status, Party Size, Actions only). Tighter row padding. Better for scanning a long list.
- Persist view preference in `localStorage` so it survives page refresh.

---

### 5c: Summary Stats Bar — ✅ DONE

- Show at the top of the guest list: **Total Guests | Attending | Declined | Pending | Total Attending Count**.
- Computed client-side from the already-loaded guest array — no extra DB call.

---

## Phase 6: UI Polish & Design Refresh

> 🎨 **Final visual pass.** All features should be functionally complete before starting this phase. The goal is to make every page feel premium, modern, and cohesive.

### Approach

1. **Screenshot audit** — Open every page in the browser, capture current state.
2. **Mockup generation** — Generate design mockups for each area using the image generation tool for user review.
3. **Implement approved designs** — Apply modern CSS patterns (no new dependencies).
4. **Mobile verification** — Test all pages at 375px, 768px, and 1280px breakpoints.

---

### 6a: Admin Dashboard & Guest Table

#### [MODIFY] `app/admin/guests/guests.module.css` + `GuestManager.tsx`

- **Toolbar cleanup** — Group buttons into logical sections (Data, Invites, Selection) with dropdown menus for less-used actions to reduce toolbar clutter.
- **Table redesign** — Better row hover states, subtle zebra striping, improved spacing.
- **Card-style elevation** — Subtle shadows and borders for visual hierarchy.
- **Status badges** — Refined color palette, consistent sizing.
- **Bulk action toolbar** — Slide-in animation, better visual weight.
- **Modals** — Smoother open/close transitions, backdrop blur consistency.

---

### 6b: Landing Page

#### [MODIFY] `app/page.tsx` + `app/globals.css`

- **Scroll-driven animations** — Reveal sections on scroll using modern CSS `animation-timeline: scroll()` or Intersection Observer.
- **Parallax effects** — Subtle depth on hero section and story photo.
- **Typography refinement** — Review font sizes, line heights, letter spacing across all sections.
- **Color palette harmony** — Ensure consistent use of design tokens, refined gradient applications.
- **Glassmorphism** — Apply to info cards (venue, schedule) for a premium feel.
- **Micro-animations** — Hover effects on interactive elements, countdown timer transitions.
- **Image optimization** — Lazy loading, blur placeholders, responsive srcset.

---

### 6c: Invite Image Design

#### [MODIFY] `app/api/invite/[token]/p1/route.tsx` + `p2/route.tsx`

- **Font sizing review** — Adjust multipliers for all text elements (names, dates, venue, time, RSVP deadline).
- **Layout balance** — Review vertical spacing and alignment across print and digital formats.
- **Text contrast** — Ensure legibility over background images (shadow, backdrop, or outline options).
- **Gifting section styling** — Review font sizes and layout on Page 2.

---

### 6d: RSVP Page

#### [MODIFY] `app/rsvp/[token]/RSVPClient.tsx`

- **Form UX** — Animated transitions between form states (initial, confirming, thank-you).
- **Input styling** — Modern focus states, floating labels or refined placeholders.
- **Button interactions** — Hover/press micro-animations.
- **Gifting card** — Premium card design on confirmation screen.

---

### 6e: Mobile & Cross-Browser

- **Touch targets** — Minimum 44px hit areas for all interactive elements.
- **Admin mobile layout** — Responsive table (horizontal scroll or card view at small breakpoints).
- **Landing page mobile** — Stack layout, adjusted font sizes, touch-friendly navigation.
- **Safari/Firefox testing** — Verify CSS compatibility, fix vendor-specific issues.
- **Lighthouse audit** — Target 90+ across Performance, Accessibility, Best Practices, SEO.

---

### 6f: Settings Page

#### [MODIFY] `app/admin/settings/SettingsForm.tsx` + `settings.module.css`

- **Section navigation** — Sticky tab bar or sidebar for jumping between settings sections.
- **Form inputs** — Consistent modern styling, better visual grouping.
- **Save feedback** — Smoother success/error animations.

---

## Full Dependency Summary

| Package | Already Installed | Needed For |
|---------|------------------|------------|
| `papaparse` | ✅ Yes | CSV parsing |
| `qrcode` | ✅ Yes | QR code on invite image |
| `next/og` (`ImageResponse`) | ✅ Yes (built-in) | Image generation |
| `jszip` | ✅ Yes — Phase 4c | ZIP bundling for bulk download |
| `pdf-lib` | ✅ Yes — Phase 4d | Print-ready PDF assembly |

---

## Open Questions — All Resolved

| # | Question | Resolution |
|---|----------|------------|
| 1 | Name cap on large parties | Cap at 4 names, then "& N others" |
| 2 | Digital invite dimensions | Fixed at 1080×1920 (9:16 portrait) |
| 3 | Gifting section on homepage | Token-gated: shown only with valid `?t=` token. Also on RSVP confirmation. |
| 4 | Invite time for non-ceremony guests | Cocktail hour time |
| 5 | Invite time for ceremony guests | Guest arrival time (new settings field, falls back to ceremony time) |
