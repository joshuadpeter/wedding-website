import styles from './guests/guests.module.css';

type GuestForStats = {
  rsvp_status: string;
  guest_members: { is_attending: boolean | null; is_active?: boolean }[];
};

export function computeGuestStats(guests: GuestForStats[]) {
  return {
    total: guests.length,
    attending: guests.filter(g => g.rsvp_status === 'attending').length,
    declined: guests.filter(g => g.rsvp_status === 'declined').length,
    pending: guests.filter(g => g.rsvp_status === 'pending').length,
    totalHeads: guests.reduce((sum, g) => {
      if (g.rsvp_status === 'attending') {
        const activeMembers = g.guest_members.filter(m => m.is_active !== false);
        if (activeMembers.length > 0) {
          const memberYes = activeMembers.filter(m => m.is_attending === true).length;
          return sum + memberYes + 1; // +1 for primary guest
        }
        return sum + 1; // just the primary guest, no members
      }
      return sum;
    }, 0),
  };
}

export function StatsBar({ stats }: {
  stats: { total: number; attending: number; declined: number; pending: number; totalHeads: number };
}) {
  return (
    <div className={styles.statsBar}>
      <div className={styles.statCard}>
        <span className={styles.statValue}>{stats.total}</span>
        <span className={styles.statLabel}>Total Guests</span>
      </div>
      <div className={`${styles.statCard} ${styles.statCardAccent}`}>
        <span className={styles.statValue}>{stats.attending}</span>
        <span className={styles.statLabel}>Attending</span>
      </div>
      <div className={`${styles.statCard} ${styles.statCardDanger}`}>
        <span className={styles.statValue}>{stats.declined}</span>
        <span className={styles.statLabel}>Declined</span>
      </div>
      <div className={`${styles.statCard} ${styles.statCardWarn}`}>
        <span className={styles.statValue}>{stats.pending}</span>
        <span className={styles.statLabel}>Pending</span>
      </div>
      <div className={styles.statCard}>
        <span className={styles.statValue}>{stats.totalHeads}</span>
        <span className={styles.statLabel}>Total Heads</span>
      </div>
    </div>
  );
}
