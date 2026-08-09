import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];

export type SortKey =
  | 'name' | 'party' | 'ceremony' | 'status' | 'tag' | 'opened' | 'responded' | 'expires';

export type SortDirection = 'asc' | 'desc';

export interface GuestSort {
  key: SortKey;
  direction: SortDirection;
}

type SortableGuest = Pick<
  GuestRow,
  | 'first_name' | 'last_name' | 'party_size' | 'rsvp_status'
  | 'ceremony_invited' | 'attending_ceremony' | 'access_count'
  | 'rsvp_responded_at' | 'token_expires_at' | 'tag'
>;

/**
 * The value a column sorts on. `null` means "no value" — those rows sink to the
 * bottom in both directions rather than flipping to the top on a reverse sort,
 * which is what people expect of a blank cell.
 */
function sortValue(guest: SortableGuest, key: SortKey): string | number | null {
  switch (key) {
    // Sorts on what the cell actually displays ("First Last"), so clicking the
    // header puts the visible text in A–Z order rather than a hidden surname.
    case 'name':
      return `${guest.first_name} ${guest.last_name}`.trim().toLowerCase();
    case 'party':
      return guest.party_size;
    // Least to most involved, so ascending walks from "not coming to the
    // ceremony" up to "is".
    case 'ceremony':
      if (!guest.ceremony_invited) return 0;
      return guest.attending_ceremony === false ? 1 : 2;
    case 'status':
      return guest.rsvp_status;
    // Untagged guests are blank cells, so they sink rather than forming a
    // group of their own at the top.
    case 'tag':
      return guest.tag?.trim().toLowerCase() || null;
    case 'opened':
      return guest.access_count ?? 0;
    case 'responded':
      return guest.rsvp_responded_at ? Date.parse(guest.rsvp_responded_at) : null;
    case 'expires':
      return guest.token_expires_at ? Date.parse(guest.token_expires_at) : null;
  }
}

/**
 * Sorts a guest list. Returns a new array; the input is left alone.
 *
 * Pure and exported so the ordering rules can be unit-tested — sorting runs on
 * the already-filtered rows, which is also what bulk actions operate on.
 */
export function sortGuests<T extends SortableGuest>(guests: T[], sort: GuestSort | null): T[] {
  if (!sort) return guests;

  const dir = sort.direction === 'asc' ? 1 : -1;

  return [...guests].sort((a, b) => {
    const av = sortValue(a, sort.key);
    const bv = sortValue(b, sort.key);

    // Missing values sink in both directions rather than flipping to the top
    // on a reverse sort, which is what people expect of a blank cell.
    if (av === null && bv !== null) return 1;
    if (bv === null && av !== null) return -1;

    if (av !== null && bv !== null) {
      if (av < bv) return -dir;
      if (av > bv) return dir;
    }

    // Equal on the sorted column, or both blank — fall back to name so the
    // order doesn't shuffle between renders when the data reloads. This applies
    // inside the blank group too, so untagged guests are alphabetical rather
    // than in whatever order the query happened to return them.
    const an = sortValue(a, 'name') as string;
    const bn = sortValue(b, 'name') as string;
    return an < bn ? -1 : an > bn ? 1 : 0;
  });
}

/**
 * What clicking a header should do next: a new column starts ascending, the
 * current one flips, and a third click clears the sort back to insertion order.
 */
export function nextSort(current: GuestSort | null, key: SortKey): GuestSort | null {
  if (current?.key !== key) return { key, direction: 'asc' };
  if (current.direction === 'asc') return { key, direction: 'desc' };
  return null;
}
