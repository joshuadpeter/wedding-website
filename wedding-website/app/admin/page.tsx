import { createClient } from '@/utils/supabase/server';
import { computeGuestStats, StatsBar } from './StatsBar';
import styles from './dashboard.module.css';

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  
  // Fetch all guests with their members (same query as Guest Management)
  const { data: guests, error } = await supabase
    .from('guests')
    .select('id, party_size, rsvp_status, ceremony_invited, attending_ceremony, guest_members(id, is_attending, is_active)');

  // Fetch vendor stats
  const { data: vendors } = await supabase
    .from('vendors')
    .select('staff_attending, meals_needed, rsvp_responded');

  if (error) {
    return <div>Error loading dashboard metrics: {error.message}</div>;
  }

  // Use shared stats computation — single source of truth
  const stats = computeGuestStats(guests || []);

  const respondedParties = guests?.filter(g => g.rsvp_status !== 'pending').length || 0;
  const responseRate = stats.total === 0 ? 0 : Math.round((respondedParties / stats.total) * 100);

  // Vendor stats
  const vendorList = vendors || [];
  const vendorStats = {
    total: vendorList.length,
    staffAttending: vendorList.reduce((s, v) => s + (v.staff_attending || 0), 0),
    mealsNeeded: vendorList.reduce((s, v) => s + (v.meals_needed || 0), 0),
    responded: vendorList.filter(v => v.rsvp_responded).length,
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Dashboard Overview</h1>
        <p className={styles.subtitle}>Here is the current status of your wedding RSVPs.</p>
      </div>

      {/* Same stats bar as Guest Management page */}
      <StatsBar stats={stats} />

      <div className={styles.progressSection}>
        <div className={styles.progressHeader}>
          <h3>RSVP Response Rate</h3>
          <span>{responseRate}%</span>
        </div>
        <div className={styles.progressBar}>
          <div 
            className={styles.progressFill} 
            style={{ width: `${responseRate}%` }}
          />
        </div>
      </div>

      {/* Vendor Stats */}
      {vendorStats.total > 0 && (
        <div className={styles.progressSection}>
          <div className={styles.progressHeader}>
            <h3>Vendor Overview</h3>
          </div>
          <div className={styles.vendorStatsGrid}>
            <div className={styles.vendorStat}>
              <span className={styles.vendorStatValue}>{vendorStats.total}</span>
              <span className={styles.vendorStatLabel}>Vendors</span>
            </div>
            <div className={styles.vendorStat}>
              <span className={styles.vendorStatValue}>{vendorStats.staffAttending}</span>
              <span className={styles.vendorStatLabel}>Staff Attending</span>
            </div>
            <div className={styles.vendorStat}>
              <span className={styles.vendorStatValue}>{vendorStats.mealsNeeded}</span>
              <span className={styles.vendorStatLabel}>Vendor Meals</span>
            </div>
            <div className={styles.vendorStat}>
              <span className={styles.vendorStatValue}>{vendorStats.responded}/{vendorStats.total}</span>
              <span className={styles.vendorStatLabel}>Responded</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
