# Seating

Table planning for the reception, plus a self-service "find your seat" page for the
venue. Seating is **per-person**: every attendee — a primary guest *and* each named
party member — is seated individually, so families can be split across tables when
needed.

- **Admin board** — `/admin/seating`: a drag-and-drop chart of the whole room.
- **In guest management** — `/admin/guests`: each guest's table shows on their row and is editable in the guest's edit panel; the CSV import/export carries a `table` column.
- **Venue page** — `/seating`: the venue-entrance QR page — tabs for Seating (search), Seating chart (room layout), Gifting and Photos.
- **Personal seat** — each guest sees their own table on their RSVP confirmation, once the admin makes seating visible.
- **Printable cards** — `/seating-chart`: 5 × 7 cards, one per page — a scan-to-find-your-seat QR card, then one card per table.

---

## Data model

Two tables (see `supabase/schema.sql` §12; health-checked by `supabase/verify.sql` #15–19):

| Table | Purpose |
|:------|:--------|
| `seating_tables` | A table in the room: `name`, `capacity`, `sort_order` (display order). |
| `seat_assignments` | One row = one person seated at one table. Polymorphic: exactly one of `guest_id` / `guest_member_id` is set (enforced by the `one_assignee` CHECK). |

Guardrails baked into the schema:

- **Nobody seated twice** — partial-unique indexes `uniq_seat_guest` / `uniq_seat_member`.
- **Deletes cascade** — removing a guest, member, or table clears the related assignments automatically.
- **Capacity** is enforced by the app (server action + UI), not a DB constraint, so an over-capacity bulk import can still be corrected afterward.

### Security

Both tables are **authenticated-only** (admin) with RLS — there is **no anon access**.
The public seat finder reads them through the **service-role** client on the server,
never from the browser, and exposes only names + table (never email, phone, dietary,
or notes). See [SECURITY.md](SECURITY.md) for the service-role boundary.

---

## Admin: the seating board (`/admin/seating`)

A two-panel board that shows the whole room at once — no data entry beyond naming tables.

**Manage tables** (collapsible panel)
- Add tables with a name and capacity; rename, re-capacity, or delete them.
- Live occupancy (`6/8`) per table.
- **Reorder** tables by dragging one onto another in the *Manage tables* list — every table is in view there, so moving the last to the first is a short drag — or by the `⋮⋮` handle in a board card's header. **Sort by name** orders them in one click, numbers in numeric order (`Table 2` before `Table 10`); it asks first, since it replaces the current order. Order persists to `sort_order` and drives every table list (board, guest-management dropdowns, public finder).

**To be seated** (left pool)
- **Follows you as you scroll** — the column stays in view down the whole board (capped at the window height; the guest list scrolls inside it), so a far table is always a short drag away.
- Everyone not yet seated, **grouped by party** and **color-coded** so a split party is obvious at a glance.
- **Search** by name or party.
- **Status filter chips** — `Attending`, `No RSVP`, `Not attending` (each with a live count). Any combination can be active; the default shows *Attending + No RSVP* so declined guests don't clutter the pool.

**Editing from the board** — click a table's name on its card to rename it, or its `6/10` count to change the number of seats (Enter saves, Esc cancels). Capacity can't go below the number already seated. Both are also editable in *Manage tables*.

**Assigning**
- **Drag** a person onto a table. Drag a **party header** to seat the whole group in one motion. Drag between tables, or back to the pool to unseat (or use the `×` on a seat).
- **Auto-scroll while dragging** — hold a person (or a table's `⋮⋮` handle) near the top or bottom edge of the window and the board scrolls, faster the closer you get, so tables below the fold are reachable.
- **Click to seat** — click a person (waiting or already seated) to open a table picker beside them: type a table name or number to filter, then press Enter or click. Click a **party header** to seat the whole party. Tables without room are shown but greyed out with the reason (`Full`, `Only 2 seats left`); the picker also offers *Move back to "To be seated"*. Keyboard: Tab to a person, Enter to open, ↑/↓ to choose, Esc to close.
- **Capacity is enforced** everywhere: a full table refuses a drop (brief red flash), the picker won't offer it, and the server re-checks on every assignment. All moves are optimistic and revert if the save fails.

**RSVP flags — so you never seat a no-show**
- The board loads *all* active guests, not just attendees, and tags each person's effective status. A party member **inherits the primary's** status: if the lead guest declined or hasn't responded, the member shows the same.
- Flags: `no RSVP` (amber) and `not attending` (red); attending people are unflagged.
- If someone was seated and *later* declines or reverts to pending, it surfaces three ways: a warning tint on the **seat**, a `⚠ n` badge on the **table**, and a `⚠ n seated but not attending` note in the **toolbar**.

**Export, QR, print & visibility** (toolbar)
- **Export CSV** — the current chart (Table, Guest, Type), including anyone unassigned.
- **Venue QR** — generates a QR code to `/seating` for the entrance sign; downloadable as PNG.
- **Print chart** — opens `/seating-chart`, the printable 5 × 7 seating cards (below).
- **Seats hidden / Guests can see seats** — toggles whether guests see their own table on their RSVP confirmation. Off until you finalise the chart.

---

## Seating in guest management (`/admin/guests`)

For quick edits without opening the board:

- **Guest rows** show a 🪑 table summary — one table, or `Table 3, 4` when a party is split.
- **Edit panel → Seating** — a capacity-aware table dropdown for the primary guest and each saved party member. Changes **save immediately** (same underlying actions as the board). *A member must be saved once before they can be seated — a new, unsaved member has no database id yet.*

### Bulk upload

The guest CSV import/export includes a **`table`** column:

- **Import** — each party is seated at the named table. If the table name doesn't exist yet, it is **created automatically**. Capacity is *not* enforced on import — fine-tune splits later on the board. Per-row problems appear in the import summary.
- **Export** — writes each guest's current table (or `Table 3, 4` for a split party), so a round-trip preserves seating.

---

## Personal seat (RSVP confirmation)

Each guest sees their own table on their RSVP confirmation and "already responded"
screens — but only after an admin turns on **"Guests can see seats"** on the board
(the `seating_visible` setting). Until then it's hidden, so tentative seating is
never revealed early. It shows a single **"Your Table"** when the whole attending
party shares one table, otherwise a per-person list; only attending people appear.

## Printable seating cards (`/seating-chart`)

Print-ready **5 × 7 in cards**, one per page, for an easel or table display —
reached from the board's **Print chart** button.

- **Card 1 — "Skip the line · Scan to find your seat"**: a large QR code to the
  public seat finder (`/seating`), couple names and date. The QR uses the same base URL as guest QR codes
  (`NEXT_PUBLIC_SITE_URL` → Vercel URL → `localhost:3000` in local dev), so check
  it shows your real domain when printing from the live site.
- **Then one card per table, in board order** (`sort_order` — reorder on the board
  or in *Manage tables*). Lists only **attending** guests, alphabetized; tables with
  nobody seated are skipped.
- **Readable at a glance**: names step down in size with table size, and tables of
  14+ switch to two columns, so every table fits on one card.
- **Admin-only**: lives outside `/admin` for a clean, chrome-free page, so it runs
  its own auth check (redirects to `/login` if signed out); `noindex`.
- **Printing**: *Print / Save as PDF* opens the browser's print dialog; the page
  requests a 5 × 7 in page with no margins (the card has its own inset for printers
  that can't print to the edge). Choose your printer's 5 × 7 paper size and set
  scale to 100%.

## Venue page (`/seating`)

The page behind the venue-entrance QR code. A pill switcher at the top offers up
to four tabs; each one only appears when it has something to show, and the chosen
tab is kept in the address (`?tab=chart|gifting|photos`) so a refresh stays put.

| Tab | Shows | Hidden when |
|:----|:------|:------------|
| **Seating** (default) | Search your name → your table, with the full directory by table below | never |
| **Seating chart** | The room layout picture; tap to open it full size and pinch-zoom | no layout picture uploaded |
| **Gifting** | The homepage gifting message (incl. bank details — a deliberate choice for this page) and the payment-link button | gifting is switched off in Settings |
| **Photos** | "Share Your Photos" card linking to your shared album, then the homepage gallery (same component, animations and lightbox) | no album link **and** an empty gallery |

**Configure it** on the admin seating board → **Venue page**: upload/replace/remove
the room layout picture (stored in the `wedding-photos` bucket; only pictures from
your own storage are accepted), and set the album link and the short message above
its button. Stored as JSON in `wedding_info` under section `venue_page` — no
migration.

Seating data rules are unchanged:

- **Server-rendered** via the service-role client; `force-dynamic` so it always reflects last-minute changes.
- Lists **only attending** people (from the confirmed guest list) and **only** names + table.
- **`noindex, nofollow`** — the guest list (and now the gifting details) are public by this model but must never be indexed. Shows a friendly empty state until seating exists.

---

## How it's built (for maintainers)

| Concern | Where |
|:--------|:------|
| Schema + guardrails | `supabase/schema.sql` §12; health checks in `supabase/verify.sql` #15–19 |
| Server actions (table CRUD, reorder, assign/unassign) | `app/admin/seating/actions.ts` |
| Admin board (data fetch) | `app/admin/seating/page.tsx` |
| Admin board (UI) | `app/admin/seating/SeatingManager.tsx` |
| Click-to-seat picker | `app/admin/seating/SeatPicker.tsx` |
| RSVP status logic (pure, unit-tested) | `lib/seating-status.ts` · `tests/unit/seating-status.test.ts` |
| Guest-management integration | `app/admin/guests/page.tsx`, `GuestManager.tsx`, `actions.ts` |
| Venue page (tabs) | `app/seating/page.tsx`, `VenueTabs.tsx`, `SeatFinder.tsx`; settings `lib/venue-page.ts`, `app/admin/seating/VenuePagePanel.tsx`, `saveVenuePage` in `actions.ts` |
| Personal seat (RSVP) | `app/rsvp/[token]/page.tsx`, `RSVPClient.tsx` (`SeatingBlock`) |
| Visibility toggle | `setSeatingVisibility` in `app/admin/seating/actions.ts` (`seating_visible` setting) |
| Printable cards | `app/seating-chart/page.tsx`, `PrintButton.tsx`, `seating-chart.module.css` |

The person-status derivation (a member inheriting the primary's decline/pending) is
the one piece of non-obvious logic; it lives in the pure `lib/seating-status.ts`
helper and is covered by unit tests.
