'use client';

import Link from 'next/link';
import styles from './seating-chart.module.css';

// Screen-only controls (hidden when printing via the stylesheet).
export default function PrintButton({ cardCount }: { cardCount: number }) {
  return (
    <div className={styles.controls}>
      <Link href="/admin/seating" className={styles.backLink}>← Back to seating</Link>
      <p className={styles.printNote}>
        {cardCount} cards · 5 × 7 in. In the print dialog, choose a 5 × 7 paper size and set scale to 100%.
      </p>
      <button type="button" className={styles.printBtn} onClick={() => window.print()}>
        Print / Save as PDF
      </button>
    </div>
  );
}
