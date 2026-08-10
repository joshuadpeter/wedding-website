import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];
type MemberRow = Database['public']['Tables']['guest_members']['Row'];
type GuestWithMembers = GuestRow & { guest_members: MemberRow[] };

/** A date column, as a plain YYYY-MM-DD so spreadsheets sort it correctly. */
function dateCell(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

/**
 * Builds the rows for the guest-list CSV export.
 *
 * Pure (no DOM, no papaparse) so the column set can be unit-tested — it's the
 * file the couple hands to a caterer or planner, so a silently dropped or
 * renamed column matters.
 *
 * `tableFor` is injected because seating lives in component state rather than
 * on the guest row.
 */
export function buildGuestExportRows(
  guests: GuestRow[],
  opts: { baseUrl: string; tableFor: (guest: GuestRow) => string | null },
): Record<string, string | number>[] {
  return guests.map(g => ({
    'First Name': g.first_name,
    'Last Name': g.last_name,
    'Email': g.email || '',
    'Party Size': g.party_size,
    'Ceremony Invited': g.ceremony_invited ? 'Yes' : 'No',
    'Attending Ceremony': g.ceremony_invited
      ? (g.attending_ceremony === false ? 'No — reception only' : 'Yes')
      : '',
    'Printed Invite': g.printed_invite ? 'Yes' : 'No',
    'Tag': g.tag || '',
    'Table': opts.tableFor(g) || '',
    'Status': g.rsvp_status,
    'Attending Count': g.attending_count || 0,
    'Invite Sent': dateCell(g.invite_sent_at),
    'Opened': g.access_count || 0,
    'Message': g.message || '',
    'Link': `${opts.baseUrl}/rsvp/${g.invite_token}`,
  }));
}

/**
 * Builds a row per *person* rather than per invitation.
 *
 * The guest export above has one row per invitation, so a party of five appears
 * as a single line — no use for catering, place cards or a door list. Here the
 * primary guest, each named member, and each still-unnamed slot all get their
 * own row, with `Primary Guest` naming whose party they belong to.
 *
 * Unnamed slots are included on purpose: leaving them out would reproduce the
 * exact undercount this export exists to fix, and it keeps the row count equal
 * to the "Invited" figure on the guest screen. Their distinct `Type` makes them
 * one click to filter away.
 *
 * Party-level columns repeat on every row so the file still reads correctly once
 * sorted by table or tag. `Table` and `Dietary Notes` are resolved per person —
 * seat assignments are polymorphic, so a member can sit apart from their host.
 */
export function buildFullGuestExportRows(
  guests: GuestWithMembers[],
  opts: {
    baseUrl: string;
    tableFor: (kind: 'guest' | 'member', id: string) => string | null;
  },
): Record<string, string | number>[] {
  const rows: Record<string, string | number>[] = [];

  for (const g of guests) {
    const host = `${g.first_name} ${g.last_name}`.trim();
    // Party-level facts, repeated on every row belonging to this invitation.
    const party = {
      'Party Size': g.party_size,
      'Tag': g.tag || '',
      'Ceremony Invited': g.ceremony_invited ? 'Yes' : 'No',
      'Attending Ceremony': g.ceremony_invited
        ? (g.attending_ceremony === false ? 'No — reception only' : 'Yes')
        : '',
      'Party Status': g.rsvp_status,
      'Invite Sent': dateCell(g.invite_sent_at),
      'Opened': g.access_count || 0,
    };

    rows.push({
      'First Name': g.first_name,
      'Last Name': g.last_name,
      'Type': 'Primary',
      'Primary Guest': '',
      ...party,
      // For the primary, attendance is the party's own reply.
      'Attending': g.rsvp_status === 'attending' ? 'Yes'
        : g.rsvp_status === 'declined' ? 'No' : '',
      'Table': opts.tableFor('guest', g.id) || '',
      'Dietary Notes': g.dietary_restrictions || '',
      'Email': g.email || '',
      'Phone': g.phone || '',
      'Message': g.message || '',
      'Link': `${opts.baseUrl}/rsvp/${g.invite_token}`,
    });

    const members = (g.guest_members || []).filter(m => m.is_active !== false);
    for (const m of members) {
      rows.push({
        'First Name': m.first_name,
        'Last Name': m.last_name || '',
        'Type': 'Party member',
        'Primary Guest': host,
        ...party,
        // Members answer for themselves; null means they haven't been asked yet.
        'Attending': m.is_attending === true ? 'Yes' : m.is_attending === false ? 'No' : '',
        'Table': opts.tableFor('member', m.id) || '',
        'Dietary Notes': m.dietary_restrictions || '',
        // Contact details and the RSVP link belong to the invitation, not the
        // member — blank rather than misleadingly repeated.
        'Email': '', 'Phone': '', 'Message': '', 'Link': '',
      });
    }

    // Slots the party is entitled to but hasn't named yet. Numbered as on the
    // invite and the RSVP form, which both call them "Guest 1..N".
    for (let i = members.length; i < Math.max((g.party_size || 1) - 1, 0); i++) {
      rows.push({
        'First Name': `Guest ${i + 1}`,
        'Last Name': '',
        'Type': 'Unnamed slot',
        'Primary Guest': host,
        ...party,
        'Attending': '',
        'Table': '', 'Dietary Notes': '',
        'Email': '', 'Phone': '', 'Message': '', 'Link': '',
      });
    }
  }

  return rows;
}
