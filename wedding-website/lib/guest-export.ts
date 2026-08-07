import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];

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
    'Message': g.message || '',
    'Link': `${opts.baseUrl}/rsvp/${g.invite_token}`,
  }));
}
