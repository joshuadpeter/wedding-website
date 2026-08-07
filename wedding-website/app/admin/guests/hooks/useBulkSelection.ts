'use client';

import { useCallback, useState } from 'react';

/**
 * Checkbox selection for the guest table.
 *
 * `toggleAll` deliberately takes the ids to act on rather than reading a guest
 * list: the header checkbox operates on the *filtered* rows, and an earlier
 * helper that assumed "all guests" was both unused and wrong once a filter was
 * active. Passing ids in makes that impossible to get wrong.
 */
export function useBulkSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  /** Select every given id, or deselect them all if they're already selected. */
  const toggleAll = useCallback((ids: string[]) => {
    setSelectedIds(prev => {
      const allSelected = ids.length > 0 && ids.every(id => prev.has(id));
      const next = new Set(prev);
      if (allSelected) ids.forEach(id => next.delete(id));
      else ids.forEach(id => next.add(id));
      return next;
    });
  }, []);

  const deselect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelectedIds(new Set()), []);

  const allSelected = useCallback(
    (ids: string[]) => ids.length > 0 && ids.every(id => selectedIds.has(id)),
    [selectedIds],
  );

  return { selectedIds, count: selectedIds.size, toggle, toggleAll, deselect, clear, allSelected };
}
