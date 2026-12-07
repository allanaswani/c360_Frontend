'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import type { BookBirthday, BookBirthdays } from '@/lib/types';
import { count, shortDate } from '@/lib/format';
import { TableExport } from './ExportMenu';
import { EmptyState, Skeleton, UnavailableState } from './States';
import { useTableSort } from './useTableSort';
import ui from './ui.module.css';
import t from './table.module.css';

type Filter = '' | 'customer' | 'family';
const WINDOWS = [7, 14];

/** Birthdays coming up in the book: the customer's own, and those of relatives who are
 *  themselves customers (linked in core banking). Date of birth from the customer
 *  master. One book-wide read an hour (backend c360/birthdays.py); each RM sees their
 *  own book. */
export function BookBirthdaysPanel() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<BookBirthdays | null>(null);
  const [kind, setKind] = useState<Filter>('');
  useEffect(() => {
    let live = true;
    api.birthdays(days).then((d) => live && setData(d)).catch((e) => live && setData({ available: false, detail: e.message }));
    return () => { live = false; };
  }, [days]);
  const all = useMemo(() => data?.items ?? [], [data]);
  const rows = useMemo(() => all.filter((a) => !kind || a.kind === kind), [all, kind]);
  const { shown, th, search } = useTableSort(rows, COLS, searchIn);

  if (!data) return <Skeleton height={160} radius={12} />;
  const chips: { key: Filter; label: string; n: number }[] = [
    { key: 'customer', label: 'Customers', n: data.customers ?? 0 },
    { key: 'family', label: 'Family members', n: data.family ?? 0 },
  ];
  return (
    <div className={ui.card} style={{ padding: 'var(--s-4) var(--s-5)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 'var(--t-sm)', fontWeight: 700 }}>
          Upcoming birthdays{data.whole_book ? ', whole book' : ' in your book'}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {WINDOWS.map((w) => (
            <button key={w} type="button" onClick={() => { if (w !== days) { setData(null); setDays(w); } }} aria-pressed={days === w}
                    style={{
                      border: `1px solid ${days === w ? 'var(--teal)' : 'var(--hairline)'}`, borderRadius: 8,
                      background: days === w ? 'color-mix(in srgb, var(--teal) 8%, transparent)' : 'var(--surface)',
                      padding: '3px 10px', cursor: 'pointer', fontSize: 'var(--t-2xs)', color: 'var(--ink-1)',
                    }}>
              Next {w} days
            </button>
          ))}
        </div>
      </div>
      {!data.available ? (
        <UnavailableState title="Birthdays could not be loaded">{data.detail ?? 'Try again shortly.'}</UnavailableState>
      ) : all.length === 0 ? (
        <EmptyState title={`No birthdays in your book in the next ${days} days`} />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0' }}>
            {chips.map((c) => (
              <button key={c.key} type="button" onClick={() => setKind(kind === c.key ? '' : c.key)}
                      aria-pressed={kind === c.key}
                      style={{
                        border: `1px solid ${kind === c.key ? 'var(--teal)' : 'var(--hairline)'}`, borderRadius: 10,
                        background: kind === c.key ? 'color-mix(in srgb, var(--teal) 6%, transparent)' : 'var(--surface)',
                        padding: '8px 12px', cursor: 'pointer', textAlign: 'left', minWidth: 150, color: 'var(--ink-1)',
                      }}>
                <div style={{ fontSize: 'var(--t-2xs)', color: 'var(--ink-3)' }}>{c.label}</div>
                <div className="tnum" style={{ fontSize: 'var(--t-lg)', fontWeight: 700, color: c.n ? 'var(--teal)' : 'var(--ink-3)' }}>
                  {count(c.n)}
                </div>
              </button>
            ))}
          </div>
          <div className={t.tools}>
            {search}
            <span className={t.count}>{shown.length} shown</span>
            <TableExport title="Upcoming birthdays" block={{
              columns: ['date', 'name', 'cust_id', 'who', 'relationship', 'turns', 'date_of_birth', 'branch', 'rm_name'],
              rows: shown.map((a) => ({
                date: a.date, name: a.name ?? '', cust_id: a.cust_id,
                who: a.kind === 'family' ? (a.relative_name ?? '') : (a.name ?? ''),
                relationship: a.relationship ?? 'customer', turns: a.turns, date_of_birth: a.date_of_birth,
                branch: a.branch ?? '', rm_name: a.rm_name ?? '',
              })),
            }} headers={{ date: 'Birthday', name: 'Customer', cust_id: 'Customer no', who: 'Whose birthday',
                          relationship: 'Relationship', turns: 'Turns', date_of_birth: 'Date of birth',
                          branch: 'Branch', rm_name: 'RM' }} />
          </div>
          <div className={`${ui.tableWrap} ${t.scroll}`} style={{ maxHeight: 420 }}>
            <table className={`${ui.table} ${t.sticky}`}>
              <thead>
                <tr>
                  {th('date', 'Birthday')}{th('name', 'Customer')}{th('title', 'Whose birthday')}
                  {data.whole_book && th('rm', 'RM')}
                </tr>
              </thead>
              <tbody>
                {shown.map((a, i) => (
                  <tr key={`${a.kind}-${a.cust_id}-${a.relative_id ?? ''}-${i}`}>
                    <td>
                      {shortDate(a.date)}
                      <div className={ui.wl_id}>{a.days_left === 0 ? 'today' : a.days_left === 1 ? 'tomorrow' : `in ${a.days_left} days`}</div>
                    </td>
                    <td>
                      <Link href={`/customers/${a.cust_id}`} className={ui.wl_cust}>{a.name ?? a.cust_id}</Link>
                      <div className={ui.wl_id}>{a.cust_id}{a.segment ? ` · ${a.segment}` : ''}{a.branch ? ` · ${a.branch}` : ''}</div>
                    </td>
                    <td style={{ whiteSpace: 'normal', minWidth: 260 }}>
                      {a.kind === 'customer' ? (
                        <span style={{ fontWeight: 600 }}>The customer turns {a.turns}</span>
                      ) : (
                        <>
                          <Link href={`/customers/${a.relative_id}`} className={ui.wl_cust}>{a.relative_name ?? a.relative_id}</Link>
                          <span style={{ color: 'var(--ink-3)' }}> ({a.relationship}) turns {a.turns}</span>
                        </>
                      )}
                      <div className={ui.wl_id}>Born {shortDate(a.date_of_birth)}</div>
                    </td>
                    {data.whole_book && <td className={ui.tMuted}>{a.rm_name ?? '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.truncated && (
            <div style={{ fontSize: 'var(--t-2xs)', color: 'var(--ink-3)', marginTop: 6 }}>
              Showing the first {count(all.length)} of {count(data.total ?? 0)}, soonest first.
            </div>
          )}
          <div style={{ fontSize: 'var(--t-2xs)', color: 'var(--ink-3)', marginTop: 6 }}>
            Family members appear only where the relative is also a customer and core banking links the two.
          </div>
        </>
      )}
    </div>
  );
}

// Module-level so the sort hook's memo is stable across renders.
const COLS: Record<string, (a: BookBirthday) => string | number | null | undefined> = {
  date: (a) => a.date, name: (a) => a.name, title: (a) => (a.kind === 'family' ? a.relative_name : a.name), rm: (a) => a.rm_name,
};
const searchIn = (a: BookBirthday) => [a.name, a.cust_id, a.branch, a.rm_name, a.relative_name, a.relationship];
