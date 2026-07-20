import styles from './rsvp.module.css';

export default function RSVPLoading() {
  return (
    <main className={styles.container}>
      <div className={styles.card} style={{ opacity: 0.6 }}>
        <div className={styles.header}>
          <div style={{ width: '120px', height: '1.25rem', background: '#f3f4f6', borderRadius: '6px', margin: '0 auto 0.5rem' }} />
          <div style={{ width: '200px', height: '2rem', background: '#f3f4f6', borderRadius: '8px', margin: '0 auto' }} />
        </div>
        <div style={{ width: '250px', height: '1.125rem', background: '#f3f4f6', borderRadius: '6px', margin: '1.5rem auto' }} />
        <div style={{ height: '200px', background: '#f3f4f6', borderRadius: '12px', marginBottom: '1rem' }} />
        <div style={{ width: '100%', height: '48px', background: '#f3f4f6', borderRadius: '9999px' }} />
      </div>
    </main>
  );
}
