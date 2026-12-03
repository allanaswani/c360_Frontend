'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { asset } from '@/lib/asset';
import { BRAND } from '@/lib/brand';
import type { Meta } from '@/lib/types';
import { initials } from '@/lib/format';
import { ThemeToggle } from './ThemeToggle';
import s from './ui.module.css';

export function TopBar() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    api.meta().then(setMeta).catch(() => setMeta(null));
  }, []);

  const onPortfolio = pathname.startsWith('/portfolio');
  const onCustomers = pathname === '/' || pathname.startsWith('/customers');
  const onBook = pathname.startsWith('/book');
  const onProperty = pathname.startsWith('/property-clients');
  const onInsurance = pathname.startsWith('/insurance-clients');
  // Whole-book links come from the signed-in user, not from /meta: when the
  // warehouse is congested /meta is slow, and the links used to vanish with it.
  const { user: me } = useAuth();
  const wholeBook = meta?.scope?.whole_book ?? me?.scope?.whole_book ?? false;

  // Where "back to apps" goes — the HFCB app launcher, OUTSIDE this app's
  // /customer-360 basePath. A plain <a> (not next/link) so the prefix isn't added;
  // env-configurable so it can point at the exact launcher route. Defaults to the
  // portfolio root on the shared domain.
  const appsHome = process.env.NEXT_PUBLIC_PORTFOLIO_HOME || '/';

  return (
    <header className={s.topbar}>
      <div className={s.brand}>
        <a href={appsHome} className={s.backHome} title={`Back to ${BRAND.bank} apps`} aria-label={`Back to ${BRAND.bank} apps`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M15 18l-6-6 6-6" /></svg>
          <span className={s.backHomeLabel}>Apps</span>
        </a>
        <Link href="/portfolio" className={s.brandLink}>
          {/* Official mark on a white tile — brand-correct on light and dark. The image
              FILE keeps its historical name; only the label comes from the brand module. */}
          <span className={s.logoTile}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a 21px static mark under the base path; next/image adds nothing here */}
            <img src={asset('/hfcb-mark.png')} alt={BRAND.markAlt} width={21} height={20} />
          </span>
          <span className={s.brandName}>Customer <b>360</b></span>
          <span className={s.brandTag}>{BRAND.tag}</span>
        </Link>
        <nav className={s.nav}>
          <Link href="/portfolio" className={`${s.navItem} ${onPortfolio ? s.navItemActive : ''}`}>Portfolio</Link>
          <Link href="/" className={`${s.navItem} ${onCustomers ? s.navItemActive : ''}`}>Customers</Link>
          <Link href="/book" className={`${s.navItem} ${onBook ? s.navItemActive : ''}`}>My book</Link>
          {/* The property register — a separate customer universe, and whole-book
              only, so it is hidden from an RM whose book contains none of it. */}
          {wholeBook && (
            <Link href="/property-clients" className={`${s.navItem} ${onProperty ? s.navItemActive : ''}`}>
              Property clients
            </Link>
          )}
          {wholeBook && (
            <Link href="/insurance-clients" className={`${s.navItem} ${onInsurance ? s.navItemActive : ''}`}>
              Insurance clients
            </Link>
          )}
        </nav>
      </div>
      <div className={s.topbarRight}>
        {meta && <DataModePill mode={meta.data_mode} asOf={meta.as_of} />}
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrator', manager: 'Management', officer: 'Relationship Manager', customer: 'Customer',
};

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const roleLabel = ROLE_LABELS[user.role_tier] ?? 'User';
  const scopeLabel = user.scope?.whole_book ? 'Whole book' : 'All customers';
  const code = user.profile.sales_code;
  return (
    <div className={s.userWrap} onMouseLeave={() => setOpen(false)}>
      {/* data-track: without it the audit logs the chip's whole inner text —
          initials, name and role run together as one string. */}
      <button className={s.userChip} data-track="Account menu"
              onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className={s.userAvatar}>{initials(user.name)}</span>
        <span className={s.userChipMeta}>
          <span className={s.userChipName}>{user.name}</span>
          <span className={s.userChipRole}>{roleLabel}</span>
        </span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className={s.userMenu} role="menu">
          <div className={s.userMenuHead}>
            <div className={s.userMenuName}>{user.name}</div>
            <div className={s.userMenuSub}>
              {roleLabel}{code ? ` · ${code}` : ''}
            </div>
            <div className={s.userMenuBook}><span className="microlabel">Scope</span> {scopeLabel}</div>
          </div>
          {user.is_admin && (
            <Link href="/admin/users" className={s.userMenuItem} role="menuitem" onClick={() => setOpen(false)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
              Manage users
            </Link>
          )}
          {user.is_admin && (
            <Link href="/admin/observability" className={s.userMenuItem} role="menuitem" onClick={() => setOpen(false)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18" /><path d="M7 14l3-4 3 3 4-6" /></svg>
              Monitoring
            </Link>
          )}
          {user.is_admin && (
            <Link href="/admin/audit" className={s.userMenuItem} role="menuitem" onClick={() => setOpen(false)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h5" /></svg>
              Audit trail
            </Link>
          )}
          {user.is_admin && (
            <Link href="/admin/health" className={s.userMenuItem} role="menuitem" onClick={() => setOpen(false)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
              Data health
            </Link>
          )}
          <button className={s.userMenuItem} onClick={() => { setOpen(false); logout(); }} role="menuitem">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></svg>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function DataModePill({ mode, asOf }: { mode: 'mock' | 'live'; asOf: string }) {
  const live = mode === 'live';
  return (
    <span className={s.modePill} title={live ? 'Connected to the live warehouse' : 'Preview data. Set C360_DATA_MODE=live to connect the warehouse'}>
      <span className={s.modeDot} style={{ background: live ? 'var(--prov-live)' : 'var(--prov-preview)' }} />
      {live ? 'Live data' : 'Preview data'}
      <span style={{ color: 'var(--ink-3)', fontWeight: 500 }}>· {new Date(asOf).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
    </span>
  );
}
