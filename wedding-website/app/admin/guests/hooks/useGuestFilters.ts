'use client';

import { useMemo, useState } from 'react';
import {
  matchesGuestFilters, collectTags, EMPTY_FILTERS,
  type GuestFilters, type StatusFilter, type TriStateFilter,
} from '@/lib/guest-filters';

/**
 * Search + filter state for the guest list, and the resulting subset.
 *
 * The matching rules themselves live in lib/guest-filters.ts so they can be
 * unit-tested; this hook only owns the state around them.
 */
export function useGuestFilters<T extends Parameters<typeof matchesGuestFilters>[0]>(guests: T[]) {
  const [filters, setFilters] = useState<GuestFilters>(EMPTY_FILTERS);

  const set = <K extends keyof GuestFilters>(key: K, value: GuestFilters[K]) =>
    setFilters(prev => ({ ...prev, [key]: value }));

  const filteredGuests = useMemo(
    () => guests.filter(g => matchesGuestFilters(g, filters)),
    [guests, filters],
  );

  const tags = useMemo(() => collectTags(guests), [guests]);

  return {
    filters,
    filteredGuests,
    tags,
    /** True when anything is narrowing the list — useful for an empty state. */
    isFiltered: JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS),
    reset: () => setFilters(EMPTY_FILTERS),
    setSearch: (v: string) => set('search', v),
    setStatus: (v: StatusFilter) => set('status', v),
    setCeremony: (v: TriStateFilter) => set('ceremony', v),
    setPrinted: (v: TriStateFilter) => set('printed', v),
    setTag: (v: string) => set('tag', v),
  };
}
