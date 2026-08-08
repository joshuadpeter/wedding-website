'use client';

import styles from '../guests.module.css';
import type { GuestSort, SortKey } from '@/lib/guest-sort';

/**
 * A clickable column header.
 *
 * Renders a real <button> inside the <th> so the column is reachable by
 * keyboard, and sets aria-sort on the cell so a screen reader announces the
 * current ordering rather than leaving the arrow as a purely visual cue.
 */
export default function SortableHeader({
  label, sortKey, sort, onSort, align,
}: {
  label: string;
  sortKey: SortKey;
  sort: GuestSort | null;
  onSort: (key: SortKey) => void;
  align?: 'left' | 'center';
}) {
  const active = sort?.key === sortKey;
  const direction = active ? sort.direction : null;

  return (
    <th
      aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none'}
      style={align === 'center' ? { textAlign: 'center' } : undefined}
    >
      <button
        type="button"
        className={`${styles.sortHeaderBtn} ${active ? styles.sortHeaderBtnActive : ''}`}
        onClick={() => onSort(sortKey)}
        title={
          !active ? `Sort by ${label}`
            : direction === 'asc' ? `Sort by ${label}, descending`
            : `Clear sorting`
        }
      >
        {label}
        <span className={styles.sortArrow} aria-hidden="true">
          {direction === 'asc' ? '▲' : direction === 'desc' ? '▼' : '↕'}
        </span>
      </button>
    </th>
  );
}
