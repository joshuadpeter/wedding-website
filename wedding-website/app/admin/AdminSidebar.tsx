'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './admin.module.css';

export default function AdminSidebar({
  userEmail,
  logoutAction,
  monogram = 'Admin',
}: {
  userEmail: string;
  logoutAction: () => Promise<void>;
  monogram?: string;
}) {
  const pathname = usePathname();

  // Persist collapsed state
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sidebarCollapsed') === 'true';
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem('sidebarCollapsed', String(collapsed));
  }, [collapsed]);

  const navItems = [
    { href: '/admin', label: 'Dashboard', icon: '📊' },
    { href: '/admin/guests', label: 'Guests', icon: '👥' },
    { href: '/admin/vendors', label: 'Vendors', icon: '🏢' },
    { href: '/admin/seating', label: 'Seating', icon: '🪑' },
    { href: '/admin/settings', label: 'Settings', icon: '⚙️' },
  ];

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ''}`}>
      <div className={styles.sidebarHeader}>
        <h2>{monogram}</h2>
        {!collapsed && <p>Admin Portal</p>}
      </div>

      <button
        className={styles.collapseBtn}
        onClick={() => setCollapsed(!collapsed)}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? '»' : '«'}
      </button>

      <nav className={styles.nav}>
        {navItems.map(item => {
          const isActive = pathname === item.href ||
            (item.href !== '/admin' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}
              title={collapsed ? item.label : undefined}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className={styles.sidebarFooter}>
        {!collapsed && <p className={styles.userEmail}>{userEmail}</p>}
        <form action={logoutAction}>
          <button type="submit" className={styles.logoutButton} title="Sign Out">
            {collapsed ? '🚪' : 'Sign Out'}
          </button>
        </form>
      </div>
    </aside>
  );
}
