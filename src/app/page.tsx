'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { CustomerSummary } from '@/lib/types';
import { ErrorState, Skeleton } from '@/components/States';
import { count, displayName, initials, kes } from '@/lib/format';
import { BRAND } from '@/lib/brand';
import { clearRecent, readRecent, type RecentCustomer } from '@/lib/recent';
import s from './home.module.css';
import ui from '@/components/ui.module.css';

/** Characters before a search runs. One letter matches half the bank. */
const MIN_CHARS = 2;

/**
 * The landing page. Search only: it used to load 25 customers on open, which nobody
 * asked for and every visit paid for. Results appear as you type; the keyboard
 * works end to end (/ to focus, arrows to move, Enter to open, Esc to clear).
 */
export default function Home() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<CustomerSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<RecentCustomer[]>([]);
  const term = q.trim();
  const searching = term.length >= MIN_CHARS;

  // localStorage is browser-only: read after mount so the server render matches.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value read after mount
  useEffect(() => { setRecent(readRecent()); }, []);

  // A new query clears the previous result and error before the next paint.
  const [shownFor, setShownFor] = useState(term);
  if (shownFor !== term) {
    setShownFor(term);
    setRows(null);
    setError(null);
    setActive(0);
  }

  useEffect(() => {
    if (!searching) return;
    let live = true;
    const t = setTimeout(() => {
      api.customers(term)
        .then((r) => live && setRows(r.results))
        .catch((e) => live && setError(e.message));
    }, 180);
    return () => { live = false; clearTimeout(t); };
  }, [term, searching]);

  // "/" focuses the search from anywhere on the page, as on most modern tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const n = rows?.length ?? 0;
    if (e.key === 'Escape') { setQ(''); return; }
    if (!n) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % n); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + n) % n); }
    if (e.key === 'Enter' && rows?.[active]) router.push(`/customers/${rows[active].cust_id}`);
  };

  return (
    <main className={`${ui.content} ${s.home}`}>
      <div className={s.glow} aria-hidden />

      <section className={s.hero}>
        <span className={s.badge}>
          <span className={s.badgeDot} />
          {BRAND.bank} Customer 360
        </span>
        <h1 className={s.title}>Find a customer</h1>
        <p className={s.lede}>
          Every account, loan, policy and interaction {BRAND.bank} holds on a customer, in one place.
        </p>

        <div className={s.searchWrap}>
          <svg className={s.searchIcon} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
          </svg>
          <input
            ref={input}
            className={s.search}
            placeholder="Search by name, customer number or ID document"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            autoFocus
            aria-label="Search customers"
            role="combobox"
            aria-expanded={searching}
            aria-controls="customer-results"
          />
          {q ? (
            <button className={s.clear} onClick={() => { setQ(''); input.current?.focus(); }} aria-label="Clear search">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          ) : (
            <kbd className={s.kbd}>/</kbd>
          )}
        </div>

        {!searching && (
          <div className={s.hints}>
            <span>Try</span>
            <span className={s.hint}>a full or partial name</span>
            <span className={s.hint}>a customer number</span>
            <span className={s.hint}>a national ID or passport</span>
            <span className={s.hint}>a company registration</span>
          </div>
        )}
      </section>

      {searching ? (
        <section className={s.results} id="customer-results" role="listbox" aria-label="Matching customers">
          {error ? (
            <ErrorState title="Search didn't complete" detail={error} />
          ) : !rows ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={s.rowSkeleton}><Skeleton height={44} radius={10} /></div>
            ))
          ) : rows.length === 0 ? (
            <div className={s.noMatch}>
              <b>No customer matches “{term}”</b>
              <span>Check the spelling, or try the customer number or ID document instead.</span>
            </div>
          ) : (
            <>
              <div className={s.resultsHead}>
                <span>{count(rows.length)} {rows.length === 1 ? 'match' : 'matches'}</span>
                <span className={s.resultsKeys}><kbd>↑</kbd><kbd>↓</kbd> move <kbd>Enter</kbd> open</span>
              </div>
              {rows.map((c, i) => (
                <CustomerRow key={c.cust_id} c={c} active={i === active} onHover={() => setActive(i)} />
              ))}
            </>
          )}
        </section>
      ) : (
        <section className={s.below}>
          {recent.length > 0 && (
            <div className={s.block}>
              <div className={s.blockHead}>
                <span>Recently opened</span>
                <button className={s.textBtn} onClick={() => { clearRecent(); setRecent([]); }}>Clear</button>
              </div>
              <div className={s.recentGrid}>
                {recent.map((r) => (
                  <Link key={r.id} href={`/customers/${r.id}`} className={s.recent}>
                    <span className={s.recentAvatar}>{initials(r.name)}</span>
                    <span className={s.recentText}>
                      <span className={s.recentName}>{r.name}</span>
                      <span className={s.recentId}>#{r.id}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className={s.block}>
            <div className={s.blockHead}><span>Jump to</span></div>
            <div className={s.shortcuts}>
              <Shortcut href="/portfolio" title="Portfolio" body="The whole book: value, trends and where to act."
                icon={<path d="M3 3v18h18M7 15l4-4 3 3 5-6" />} />
              <Shortcut href="/book" title="My book" body="Your own customers and today's call list."
                icon={<><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M17 11l2 2 4-4" /></>} />
              <Shortcut href="/insurance-clients" title="Insurance clients" body="Policy holders, including those who don't bank with us."
                icon={<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />} />
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

function Shortcut({ href, title, body, icon }: { href: string; title: string; body: string; icon: React.ReactNode }) {
  return (
    <Link href={href} className={s.shortcut}>
      <span className={s.shortcutIcon}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
      </span>
      <span className={s.shortcutTitle}>{title}</span>
      <span className={s.shortcutBody}>{body}</span>
      <svg className={s.shortcutArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </Link>
  );
}

function CustomerRow({ c, active, onHover }: { c: CustomerSummary; active: boolean; onHover: () => void }) {
  return (
    <Link href={`/customers/${c.cust_id}`} className={`${s.row} ${active ? s.rowActive : ''}`}
          role="option" aria-selected={active} onMouseEnter={onHover}>
      <div className={s.rowAvatar}>{initials(c.name)}</div>
      <div className={s.rowMain}>
        <div className={s.rowName}>{displayName(c.name)}</div>
        <div className={s.rowMeta}>
          <span className={s.metaItem}>#{c.cust_id}</span>
          {c.segment && <span className={s.metaItem}>{displayName(c.segment)}</span>}
          {c.branch && <span className={s.metaItem}>{displayName(c.branch)}</span>}
          {c.rm_name && <span className={s.metaItem}>RM {displayName(c.rm_name)}</span>}
        </div>
      </div>
      {c.id_no && (
        <span className={s.idChip} title={`${c.id_type ?? 'ID'}: ${c.id_no}`}>
          <span>{c.id_type ?? 'ID'}</span> <b>{c.id_no}</b>
        </span>
      )}
      {c.value != null && (
        <div className={s.rowFig}>
          <span className={s.rowFigLabel}>Value</span>
          <span className={s.rowFigVal}>{kes(c.value)}</span>
        </div>
      )}
      {c.products_held != null && (
        <div className={s.rowFig}>
          <span className={s.rowFigLabel}>Products</span>
          <span className={s.rowFigVal}>{count(c.products_held)}</span>
        </div>
      )}
      <svg className={s.rowChevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 6l6 6-6 6" /></svg>
    </Link>
  );
}
