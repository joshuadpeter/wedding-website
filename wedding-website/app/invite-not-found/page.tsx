import Link from 'next/link';
import type { Metadata } from 'next';
import { getWeddingMeta } from '@/lib/wedding-meta';
import styles from './not-found.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { coupleNames } = await getWeddingMeta();
  return {
    title: `Invitation Not Found | ${coupleNames}`,
    description: 'We could not find your wedding invitation.',
  };
}

export default function InviteNotFound() {
  return (
    <main className={styles.container}>
      <div className={styles.content}>
        <h1 className={styles.title}>Invitation Not Found</h1>
        <p className={styles.message}>
          We couldn&apos;t find an invitation matching that link. Please check that you copied the link correctly from your invitation, or contact us directly if you believe this is an error.
        </p>
        <Link href="/" className={styles.button}>
          Return Home
        </Link>
      </div>
    </main>
  );
}
