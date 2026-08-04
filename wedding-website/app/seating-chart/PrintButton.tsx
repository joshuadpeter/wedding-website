'use client';

import Link from 'next/link';
import styles from './seating-chart.module.css';

// Screen-only controls (hidden when printing via the stylesheet).
export default function PrintButton() {
  return (
    <div className={styles.controls}>
      <Link href="/admin/seating" className={styles.backLink}>← Back to seating</Link>
      <button type="button" className={styles.printBtn} onClick={() => window.print()}>
        🖨 Print / Save as PDF
      </button>
    </div>
  );
}
