'use client';

import { useEffect, useMemo, useState } from 'react';
import { sortGuests, nextSort, parseStoredSort, type GuestSort, type SortKey } from '@/lib/guest-sort';

/** Matches the 'guestTableView' key used for the compact/expanded toggle. */
const STORAGE_KEY = 'guestTableSort';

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

  // Restored after mount, not in the initialiser. Reading localStorage during
  // the first render makes the client disagree with the server-rendered HTML —
  // React reports a hydration mismatch and throws away that subtree. The cost is
  // one frame in the original order, which is imperceptible on a table.
  useEffect(() => {
    const stored = parseStoredSort(localStorage.getItem(STORAGE_KEY));
    if (stored) setSort(stored);
  }, []);

  const sortedGuests = useMemo(() => sortGuests(guests, sort), [guests, sort]);

  return {
    sort,
    sortedGuests,
    /** Cycles that column: ascending → descending → unsorted. */
    toggle: (key: SortKey) => setSort(current => {
      const next = nextSort(current, key);
      if (typeof window !== 'undefined') {
        if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        else localStorage.removeItem(STORAGE_KEY);
      }
      return next;
    }),
  };
}
