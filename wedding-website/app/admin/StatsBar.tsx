import styles from './guests/guests.module.css';

type GuestForStats = {
  rsvp_status: string;
  ceremony_invited?: boolean;
  attending_ceremony?: boolean | null;
  guest_members: { is_attending: boolean | null; is_active?: boolean }[];
};

/** Heads attending from one party: primary + any members who said yes. */
function headsFor(g: GuestForStats) {
  const activeMembers = g.guest_members.filter(m => m.is_active !== false);
  if (activeMembers.length > 0) {
    return activeMembers.filter(m => m.is_attending === true).length + 1; // +1 primary
  }
  return 1; // just the primary guest, no members
}

export function computeGuestStats(guests: GuestForStats[]) {
  return {
    total: guests.length,
    attending: guests.filter(g => g.rsvp_status === 'attending').length,
    declined: guests.filter(g => g.rsvp_status === 'declined').length,
    pending: guests.filter(g => g.rsvp_status === 'pending').length,
    totalHeads: guests.reduce(
      (sum, g) => (g.rsvp_status === 'attending' ? sum + headsFor(g) : sum),
      0,
    ),
    // Heads attending the ceremony: attending + ceremony-invited parties that
    // haven't opted out (NULL = legacy/not asked, treated as attending).
    ceremonyHeads: guests.reduce((sum, g) => {
      if (g.rsvp_status !== 'attending') return sum;
      if (!g.ceremony_invited) return sum;
      if (g.attending_ceremony === false) return sum;
      return sum + headsFor(g);
    }, 0),
  };
}

export function StatsBar({ stats }: {
  stats: { total: number; attending: number; declined: number; pending: number; totalHeads: number; ceremonyHeads?: number };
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
      {stats.ceremonyHeads !== undefined && (
        <div className={styles.statCard}>
          <span className={styles.statValue}>{stats.ceremonyHeads}</span>
          <span className={styles.statLabel}>Ceremony</span>
        </div>
      )}
    </div>
  );
}
