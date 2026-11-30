import type { ReactNode } from 'react';
import type { Provenance } from '@/lib/types';
import { ProvenanceBadge } from './ProvenanceBadge';
import s from './ui.module.css';

/** Chart/section card. Every chart states the question it answers (a hard product
 *  rule — no decorative charts), and carries its provenance badge in the header. */
export function Card({
  title,
  question,
  status,
  note,
  right,
  className,
  children,
}: {
  title: string;
  question?: string;
  status?: Provenance;
  note?: string;
  right?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`${s.card} ${className ?? ''}`}>
      <header className={s.cardHead}>
        {/* The question stays (a product rule) but as a tooltip on an info mark, not a
            grey line under every title - those lines were half the screen's noise. */}
        <div className={s.cardTitleRow}>
          <h3 className={s.cardTitle}>{title}</h3>
          {question && (
            <span className={s.cardQ} tabIndex={0} role="img" aria-label={question} title={question}>
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <circle cx="8" cy="8" r="6.25" /><path d="M8 7.2v3.6M8 5.2h.01" strokeLinecap="round" />
              </svg>
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {status && <ProvenanceBadge status={status} note={note} />}
          {right}
        </div>
      </header>
      <div className={s.cardBody}>{children}</div>
    </section>
  );
}
