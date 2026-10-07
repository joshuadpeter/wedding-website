# Seating

Table planning for the reception, plus a self-service "find your seat" page for the
venue. Seating is **per-person**: every attendee — a primary guest *and* each named
party member — is seated individually, so families can be split across tables when
needed.

- **Admin board** — `/admin/seating`: a drag-and-drop chart of the whole room.
- **In guest management** — `/admin/guests`: each guest's table shows on their row and is editable in the guest's edit panel; the CSV import/export carries a `table` column.
- **Public seat finder** — `/seating`: a mobile-first, searchable directory for a venue-entrance QR code.
- **Personal seat** — each guest sees their own table on their RSVP confirmation, once the admin makes seating visible.
- **Printable chart** — `/seating-chart`: a traditional, print-to-PDF chart of every table and its guests.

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
- **Print chart** — opens `/seating-chart`, the printable traditional chart (below).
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

## Printable seating chart (`/seating-chart`)

A traditional, print-ready chart of every table and its guests — reached from the
board's **Print chart** button.

- **Admin-only**: lives outside `/admin` for a clean, chrome-free page, so it runs
  its own auth check (redirects to `/login` if signed out); `noindex`.
- Couple names + date header, tables in an elegant serif grid, each table kept
  whole across page breaks (`break-inside: avoid`).
- Lists only **attending** guests; tables with nobody seated are omitted.
- **Print / Save as PDF** uses the browser's print dialog (`window.print()`), so the
  output uses the site's fonts and scales to any number of tables.

## Public seat finder (`/seating`)

A mobile-first page for a printed QR code at the venue entrance.

- **Server-rendered** via the service-role client; `force-dynamic` so it always reflects last-minute changes.
- **Searchable** — a guest types their name and sees their table; with the box empty it shows the full directory grouped by table.
- Lists **only attending** people (from the confirmed guest list) and **only** names + table.
- **`noindex, nofollow`** — the guest list is public by this model but must never be indexed. Shows a friendly empty state until seating exists.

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
| Public finder | `app/seating/page.tsx`, `SeatFinder.tsx` |
| Personal seat (RSVP) | `app/rsvp/[token]/page.tsx`, `RSVPClient.tsx` (`SeatingBlock`) |
| Visibility toggle | `setSeatingVisibility` in `app/admin/seating/actions.ts` (`seating_visible` setting) |
| Printable chart | `app/seating-chart/page.tsx`, `PrintButton.tsx` |

The person-status derivation (a member inheriting the primary's decline/pending) is
the one piece of non-obvious logic; it lives in the pure `lib/seating-status.ts`
helper and is covered by unit tests.
