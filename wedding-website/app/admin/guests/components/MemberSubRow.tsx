'use client';

import styles from '../guests.module.css';
import type { MemberRow } from '../types';

/**
 * The expandable row beneath a guest, listing their party.
 *
 * Two shapes: named members render as-is; a party with no named members shows
 * placeholder "Guest 1..n" rows, with attendance inferred from attending_count.
 */
export default function MemberSubRow({
  members,
  partySize,
  attendingCount,
  rsvpStatus,
}: {
  members: MemberRow[];
  partySize: number;
  attendingCount: number | null;
  rsvpStatus: string;
}) {
  const extraSlots = partySize - 1;

  // Generate rows for unnamed slots based on attending_count
  if (members.length === 0) {
    // How many extras attended? attending_count includes the primary guest, so subtract 1.
    const extrasAttending =
      rsvpStatus === 'attending'
        ? Math.max(0, (attendingCount ?? 0) - 1)
        : 0;

    const rows = Array.from({ length: extraSlots }, (_, i) => ({
      label: `Guest ${i + 1}`,
      attending: rsvpStatus === 'pending' ? null : i < extrasAttending,
    }));

    return (
      <tr className={styles.memberSubRow}>
        <td colSpan={9} className={styles.memberSubCell}>
          <table className={styles.memberTable}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Dietary Notes</th>
                <th>Attending</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  <td><em style={{ color: '#9ca3af' }}>{row.label}</em></td>
                  <td>—</td>
                  <td>
                    {row.attending === null
                      ? <span style={{ color: '#9ca3af', fontSize: '0.85rem' }}>—</span>
                      : row.attending
                      ? <span className={`${styles.statusBadge} ${styles.statusattending}`}>✓ Yes</span>
                      : <span className={`${styles.statusBadge} ${styles.statusdeclined}`}>✗ No</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </td>
      </tr>
    );
  }

  // Named members table
  return (
    <tr className={styles.memberSubRow}>
      <td colSpan={7} className={styles.memberSubCell}>
        <table className={styles.memberTable}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Dietary Notes</th>
              <th>Attending</th>
            </tr>
          </thead>
          <tbody>
            {members.map(m => (
              <tr key={m.id}>
                <td>{m.first_name} {m.last_name || ''}</td>
                <td>{m.dietary_restrictions || '—'}</td>
                <td>
                  {m.is_attending === null
                    ? <span style={{ color: '#9ca3af', fontSize: '0.85rem' }}>—</span>
                    : m.is_attending
                    ? <span className={`${styles.statusBadge} ${styles.statusattending}`}>✓ Yes</span>
                    : <span className={`${styles.statusBadge} ${styles.statusdeclined}`}>✗ No</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </td>
    </tr>
  );
}
