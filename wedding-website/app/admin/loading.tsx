import styles from './dashboard.module.css';

export default function AdminLoading() {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div style={{ width: '200px', height: '2rem', background: '#f3f4f6', borderRadius: '8px', marginBottom: '0.5rem' }} />
        <div style={{ width: '280px', height: '1rem', background: '#f3f4f6', borderRadius: '6px' }} />
      </div>
      <div className={styles.metricsGrid}>
        {[1, 2, 3, 4].map(i => (
          <div key={i} className={styles.metricCard} style={{ opacity: 0.5 }}>
            <div style={{ width: '80px', height: '0.875rem', background: '#f3f4f6', borderRadius: '4px', marginBottom: '0.75rem' }} />
            <div style={{ width: '60px', height: '2.5rem', background: '#f3f4f6', borderRadius: '6px', marginBottom: '0.5rem' }} />
            <div style={{ width: '120px', height: '0.875rem', background: '#f3f4f6', borderRadius: '4px' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
