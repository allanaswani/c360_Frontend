'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import s from './adminChrome.module.css';

const SECTIONS: { href: string; label: string; note: string; icon: ReactNode }[] = [
  { href: '/admin/observability', label: 'Monitoring', note: 'Traffic, latency, uptime',
    icon: <path d="M3 3v18h18M7 14l3-4 3 3 4-6" /> },
  { href: '/admin/audit', label: 'Audit trail', note: 'Who did what, when',
    icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></> },
  { href: '/admin/health', label: 'Data health', note: 'Warehouse freshness',
    icon: <path d="M22 12h-4l-3 9L9 3l-3 9H2" /> },
  { href: '/admin/users', label: 'Users & access', note: 'Roles and scope',
    icon: <><circle cx="9" cy="7" r="4" /><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M22 21v-2a4 4 0 0 0-3-3.9" /></> },
];

/**
 * The Operations frame. A sidebar replaces the tab strip each page drew under its
 * header: the section is a console you move around in, and a fixed rail says where
 * you are and what else is here. Non-admins get the page alone (which refuses them).
 */
export function OpsShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const path = usePathname() ?? '';
  if (!user?.is_admin) return <>{children}</>;
  return (
    <div className={s.shell}>
      <aside className={s.rail} aria-label="Operations">
        <div className={s.railHead}>
          <span className={s.railKicker}>Customer 360</span>
          <span className={s.railTitle}>Operations</span>
        </div>
        <nav className={s.railNav}>
          {SECTIONS.map((sec) => {
            const on = path.endsWith(sec.href) || path.includes(`${sec.href}/`);
            return (
              <Link key={sec.href} href={sec.href} className={s.railItem} aria-current={on ? 'page' : undefined}>
                <span className={s.railIcon}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{sec.icon}</svg>
                </span>
                <span className={s.railText}>
                  <span className={s.railLabel}>{sec.label}</span>
                  <span className={s.railNote}>{sec.note}</span>
                </span>
              </Link>
            );
          })}
        </nav>
        <Link href="/" className={s.railBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
          Back to customers
        </Link>
      </aside>
      <div className={s.shellMain}>{children}</div>
    </div>
  );
}
