import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getWeddingMeta } from '@/lib/wedding-meta';
import { logout } from '../login/actions';
import AdminSidebar from './AdminSidebar';
import styles from './admin.module.css';

export const metadata = {
  title: 'Admin Dashboard',
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Couple initials for the sidebar monogram (falls back to "Admin" when unset).
  const { partner1, partner2, configured } = await getWeddingMeta();
  const monogram = configured
    ? `${partner1.charAt(0)} & ${partner2.charAt(0)}`.toUpperCase()
    : 'Admin';

  return (
    <div className={styles.layout}>
      <AdminSidebar userEmail={user.email || ''} logoutAction={logout} monogram={monogram} />
      <main className={styles.main}>
        {children}
      </main>
    </div>
  );
}
