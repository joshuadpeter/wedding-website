import type { Database } from '@/lib/database.types';

type GuestRow = Database['public']['Tables']['guests']['Row'];

export type StatusFilter = 'all' | 'pending' | 'attending' | 'declined';
export type TriStateFilter = 'all' | 'yes' | 'no';

export interface GuestFilters {
  /** Matched against full name and email, case-insensitively. */
  search: string;
  status: StatusFilter;
  ceremony: TriStateFilter;
  printed: TriStateFilter;
  /** 'all', or an exact tag value. */
  tag: string;
}

export const EMPTY_FILTERS: GuestFilters = {
  search: '',
  status: 'all',
  ceremony: 'all',
  printed: 'all',
  tag: 'all',
};

/**
 * Whether one guest survives the current filters.
 *
 * Pure and exported so the matching rules can be unit-tested — this decides
 * what the admin sees and, via the header checkbox, what bulk delete acts on.
 */
export function matchesGuestFilters<T extends Pick<
  GuestRow, 'first_name' | 'last_name' | 'email' | 'rsvp_status' | 'ceremony_invited' | 'printed_invite' | 'tag'
>>(guest: T, filters: GuestFilters): boolean {
  if (filters.search) {
    const q = filters.search.toLowerCase();
    const nameMatch = `${guest.first_name} ${guest.last_name}`.toLowerCase().includes(q);
    const emailMatch = guest.email?.toLowerCase().includes(q) ?? false;
    if (!nameMatch && !emailMatch) return false;
  }

  if (filters.status !== 'all' && guest.rsvp_status !== filters.status) return false;

  if (filters.ceremony === 'yes' && !guest.ceremony_invited) return false;
  if (filters.ceremony === 'no' && guest.ceremony_invited) return false;

  if (filters.printed === 'yes' && !guest.printed_invite) return false;
  if (filters.printed === 'no' && guest.printed_invite) return false;

  if (filters.tag !== 'all' && (guest.tag || '') !== filters.tag) return false;

  return true;
}

/** The tag values actually in use, for the filter dropdown. */
export function collectTags<T extends Pick<GuestRow, 'tag'>>(guests: T[]): string[] {
  return Array.from(new Set(guests.map(g => g.tag).filter(Boolean) as string[])).sort();
}
