import Link from 'next/link';
import styles from '@/app/invite-not-found/not-found.module.css';

export default function RSVPNotFound() {
  return (
    <main className={styles.container}>
      <div className={styles.content}>
        <h1 className={styles.title}>Invitation Not Found</h1>
        <p className={styles.message}>
          We couldn&apos;t find an invitation matching that link. Please check
          that you copied the link correctly from your invitation, or contact
          us directly if you believe this is an error.
        </p>
        <Link href="/" className={styles.button}>
          Return Home
        </Link>
      </div>
    </main>
  );
}
