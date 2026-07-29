import { createClient } from '@/utils/supabase/server';
import VendorManager from './VendorManager';
import styles from './vendors.module.css';

export default async function VendorsPage() {
  const supabase = await createClient();

  const { data: vendors, error } = await supabase
    .from('vendors')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return <div>Error loading vendors: {error.message}</div>;
  }

  // Get the base URL for vendor RSVP links
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null)
    || 'http://localhost:3000';

  // Fetch couple names and date for the PDF header
  const { data: weddingRows } = await supabase
    .from('wedding_info')
    .select('section, title, content')
    .in('section', ['couple', 'wedding_date']);

  const coupleRow = weddingRows?.find(r => r.section === 'couple');
  const dateRow = weddingRows?.find(r => r.section === 'wedding_date');

  const weddingDetails = {
    partner1: coupleRow?.title || 'Joshua',
    partner2: coupleRow?.content || 'Sasha',
    weddingDate: dateRow?.title || 'October 10, 2026',
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Vendor Management</h1>
          <p className={styles.subtitle}>Track vendors, staff headcounts, and day-of logistics.</p>
        </div>
      </div>

      <VendorManager initialVendors={vendors || []} baseUrl={baseUrl} weddingDetails={weddingDetails} />
    </div>
  );
}
