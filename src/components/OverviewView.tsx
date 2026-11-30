'use client';
import { DOMAIN_KEY } from '@/lib/brand';

import type { CustomerOverview, DomainSnapshot } from '@/lib/types';
import { kes } from '@/lib/format';
import { Card } from './Card';
import { ProvenanceBadge } from './ProvenanceBadge';
import { PartToWhole } from './charts/PartToWhole';
import { StackedAreaChart } from './charts/StackedAreaChart';
import { Skeleton } from './States';
import ui from './ui.module.css';

// Domain identity colours (fixed) for the value-by-domain donut.
const DOMAIN_COLOR: Record<string, string> = {
  // Keyed by the API's by-domain LABEL, which is brand copy - so it is read from
  // the brand module, not typed, or a rename silently stops matching and the
  // domain loses its colour.
  [DOMAIN_KEY.bank]: 'var(--cat-1)',
  Whizz: 'var(--cat-2)',
  Properties: 'var(--cat-3)',
  Bancassurance: 'var(--cat-4)',   // was the status coral, which reads as a warning
};

/** Level 2 overview — where value sits across domains, whether it's growing, and
 *  per-domain snapshots that drill into Level 3. */
export function OverviewView({ overview, onOpenDomain }: { overview: CustomerOverview | null; onOpenDomain: (tab: string) => void }) {
  if (!overview) return <OverviewSkeleton />;

  const slices = overview.value_by_domain.slices;
  const data = slices.map((s) => ({ label: s.domain, value: s.value }));
  const colors = slices.map((s) => DOMAIN_COLOR[s.domain] ?? 'var(--cat-other)');

  // Domains with nothing in them are one quiet line, not a card each with a red
  // "not sourced" badge. A donut with one slice says nothing, so it shows only when
  // value sits in two or more places.
  const filled = overview.domain_snapshots.filter((x) => x.value !== null);
  const empty = overview.domain_snapshots.filter((x) => x.value === null);
  const showDonut = slices.filter((x) => (x.value ?? 0) > 0).length >= 2;
  return (
    <div className="fadeUp">
      <div className={ui.snapGrid}>
        {filled.map((snap) => (
          <SnapshotCard key={snap.domain} snap={snap} onOpen={() => onOpenDomain(snap.tab)} />
        ))}
      </div>
      {empty.length > 0 && (
        <div className={ui.snapNone}>
          {empty.map((x, i) => (
            <span key={x.domain}>
              {i > 0 && <span aria-hidden="true"> · </span>}
              <button type="button" className={ui.snapNoneLink} onClick={() => onOpenDomain(x.tab)}>{x.domain}</button>
              {': '}{x.label.charAt(0).toLowerCase() + x.label.slice(1)}
            </span>
          ))}
        </div>
      )}

      <div className={showDonut ? ui.chartGrid : ui.chartGridOne}>
        {showDonut && (
          <Card title="Value by domain" question={overview.value_by_domain.question} note={overview.value_by_domain.note}>
            <PartToWhole data={data} fmt="kes" colors={colors} centerLabel="Total" />
          </Card>
        )}
        <Card
          title="Relationship trend"
          question={overview.relationship_trend.question}
          status={overview.relationship_trend.status}
          note={overview.relationship_trend.note}
        >
          <StackedAreaChart
            data={overview.relationship_trend.series}
            series={[
              { name: 'Deposits', dataKey: 'deposits', colorRole: 1 },
              // No loans in the window: no orange line at zero and no "Loans" legend.
              ...(overview.relationship_trend.series.some((p) => Number(p.loans) > 0)
                ? [{ name: 'Loans', dataKey: 'loans', colorRole: 2 }] : []),
            ]}
            fmt="kes"
            height={196}
          />
        </Card>
      </div>
    </div>
  );
}

function SnapshotCard({ snap, onOpen }: { snap: DomainSnapshot; onOpen: () => void }) {
  const empty = snap.value === null;
  return (
    <button className={ui.snapCard} onClick={onOpen}>
      <div className={ui.snapTop}>
        <span className={ui.snapDomain}>{snap.domain}</span>
        <ProvenanceBadge status={snap.status} />
      </div>
      {empty ? (
        <div className={ui.snapEmpty}>{snap.label}</div>
      ) : (
        <>
          <div className={`${ui.snapValue} tnum`}>{kes(snap.value)}</div>
          <div className={ui.snapLabel}>{snap.label}</div>
          {snap.sub && <div className={ui.snapSub}>{snap.sub}</div>}
        </>
      )}
      <span className={ui.snapArrow}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 6l6 6-6 6" /></svg>
      </span>
    </button>
  );
}

function OverviewSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className={ui.snapGrid}>
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} height={104} radius={12} />)}
      </div>
      <div className={ui.chartGrid}>
        <Skeleton height={220} radius={12} /><Skeleton height={220} radius={12} />
      </div>
    </div>
  );
}
