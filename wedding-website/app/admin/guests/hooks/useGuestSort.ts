'use client';

import { useMemo, useState } from 'react';
import { sortGuests, nextSort, type GuestSort, type SortKey } from '@/lib/guest-sort';

/**
 * Column sort state for the guest list, and the reordered rows.
 *
 * The ordering rules live in lib/guest-sort.ts so they can be unit-tested;
 * this hook only owns the state around them. Applied *after* filtering, so
 * sorting never changes which guests a bulk action would touch — only the
 * order they appear in.
 */
export function useGuestSort<T extends Parameters<typeof sortGuests>[0][number]>(guests: T[]) {
  const [sort, setSort] = useState<GuestSort | null>(null);

  const sortedGuests = useMemo(() => sortGuests(guests, sort), [guests, sort]);

  return {
    sort,
    sortedGuests,
    /** Cycles that column: ascending → descending → unsorted. */
    toggle: (key: SortKey) => setSort(current => nextSort(current, key)),
  };
}
