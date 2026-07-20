import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { logout } from '../login/actions';
import AdminSidebar from './AdminSidebar';
import styles from './admin.module.css';

export const metadata = {
  title: 'Admin Dashboard | Joshua & Sasha',
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className={styles.layout}>
      <AdminSidebar userEmail={user.email || ''} logoutAction={logout} />
      <main className={styles.main}>
        {children}
      </main>
    </div>
  );
}
