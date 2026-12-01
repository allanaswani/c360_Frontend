'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import type { CustomerDetail, Meta, CustomerInsights as InsightsData, CustomerOverview, DomainPayload, HFCBDomain, LinkedParties as LinkedPartiesData, Recommendations } from '@/lib/types';
import { CustomerHeader } from '@/components/CustomerHeader';
import { SignalStrip } from '@/components/SignalStrip';
import { ProductStrip } from '@/components/ProductStrip';
import { PropertyClientNotice } from '@/components/PropertyClientNotice';
import { LinkedParties } from '@/components/LinkedParties';
import { RelatedParties } from '@/components/RelatedParties';
import { DomainTabs } from '@/components/DomainTabs';
import { PeriodFilter } from '@/components/PeriodFilter';
import { shortDate } from '@/lib/format';
import { RecommendationPanel } from '@/components/RecommendationPanel';
import { AskPanel } from '@/components/AskPanel';
import { OverviewView } from '@/components/OverviewView';
import { RelationshipPanel } from '@/components/RelationshipPanel';
import { SafeSection } from '@/components/SafeSection';
import { HFCBView } from '@/components/HFCBView';
import { DomainView } from '@/components/DomainView';
import { ErrorState, Skeleton } from '@/components/States';
import ui from '@/components/ui.module.css';
import { TYPE } from '@/lib/type';
import { BRAND } from '@/lib/brand';

const DOMAIN_LABEL: Record<string, { title: string; sub: string }> = {
  overview: { title: 'Overview', sub: 'Where value sits across domains, and the trend' },
  hfcb: { title: `${BRAND.bank} · Core banking`, sub: 'Deposits, lending and channel activity' },
  whizz: { title: 'Whizz · Digital', sub: 'Mobile wallet and digital lending' },
  properties: { title: 'Properties', sub: 'Real-estate holdings and loan-to-value' },
  bancassurance: { title: 'Bancassurance', sub: 'Insurance policies and premiums' },
};

const VALID_PERIODS = new Set(['7D', '30D', 'QTD', 'YTD']);

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  // URL is the source of truth for period + tab → every view is shareable.
  const period = VALID_PERIODS.has(search.get('period') ?? '') ? search.get('period')! : '30D';
  const tab = search.get('tab') ?? 'overview';

  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [linked, setLinked] = useState<LinkedPartiesData | null>(null);
  const [recs, setRecs] = useState<Recommendations | null>(null);
  const [recsFailed, setRecsFailed] = useState(false);
  const [overview, setOverview] = useState<CustomerOverview | null>(null);
  const [hfcb, setHfcb] = useState<HFCBDomain | null>(null);
  const [other, setOther] = useState<DomainPayload | null>(null);
  const [meta, setMeta] = useState<{ as_of: string; freshness?: Meta['freshness'] } | null>(null);
  // Last customer-facing transaction — loaded from its own (sometimes slow) endpoint so
  // it never blocks the header; the chip shows 'Checking…' until this resolves.
  const [lastTxn, setLastTxn] = useState<{ value: string | null; note?: string } | null>(null);
  // Products held, facilities, activity, revenue and the customer file. Its own request
  // (several warehouse reads) so it never holds up the header; cached server-side.
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [insightsFailed, setInsightsFailed] = useState(false);
  const [error, setError] = useState<{ code: number; msg: string } | null>(null);
  // Bumped to force a re-fetch of the active domain payload (the "Retry" affordance
  // on an unavailable domain, so an RM can recover without reloading the whole page).
  const [reloadTick, setReloadTick] = useState(0);

  const setParam = useCallback(
    (key: string, val: string) => {
      const next = new URLSearchParams(search.toString());
      next.set(key, val);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [search, router, pathname],
  );

  // Moving to another customer clears the previous one's data during render, so
  // nothing of theirs is ever painted under the new customer's name.
  const [loadedId, setLoadedId] = useState(id);
  if (loadedId !== id) {
    setLoadedId(id);
    setError(null);
    setDetail(null);
    setRecs(null);
    setRecsFailed(false);
    setLinked(null);
    setLastTxn(null);
    setInsights(null);
    setInsightsFailed(false);
  }

  // Identity and meta — fetched once per customer. Recommendations load on their own:
  // they used to be in this Promise.all, so the header waited for the slowest panel on
  // the page and a recommendations timeout showed "Couldn't load this customer".
  useEffect(() => {
    let live = true;
    Promise.all([api.customer(id), api.meta()])
      .then(([d, m]) => {
        if (!live) return;
        setDetail(d);
        setMeta({ as_of: m.as_of, freshness: m.freshness });
      })
      .catch((e: ApiError) => live && setError({ code: e.status, msg: e.message }));
    api.recommendations(id).then((r) => live && setRecs(r)).catch(() => live && setRecsFailed(true));
    // Linked parties + last-transaction load independently — a slow or empty result
    // never blocks the page. Last-transaction can be a multi-second warehouse probe.
    api.linked(id).then((l) => live && setLinked(l)).catch(() => live && setLinked(null));
    api.lastTransaction(id).then((x) => live && setLastTxn(x.last_transaction)).catch(() => { /* chip stays hidden-safe */ });
    api.insights(id).then((x) => live && setInsights(x)).catch(() => live && setInsightsFailed(true));
    return () => { live = false; };
  }, [id]);

  // A new tab, period, customer or retry clears the previous payload the same way.
  const tabKey = `${id}|${tab}|${period}|${reloadTick}`;
  const [loadedTab, setLoadedTab] = useState(tabKey);
  if (loadedTab !== tabKey) {
    setLoadedTab(tabKey);
    setOverview(null);
    setHfcb(null);
    setOther(null);
  }

  // Active-tab payload — re-fetched whenever the tab or global period changes.
  useEffect(() => {
    let live = true;
    if (tab === 'overview') {
      api.overview(id, period).then((d) => live && setOverview(d)).catch(() => live && setOverview(null));
    } else if (tab === 'hfcb') {
      api.hfcb(id, period).then((d) => live && setHfcb(d)).catch(() => live && setHfcb(null));
    } else {
      api.domain(id, tab, period).then((d) => live && setOther(d)).catch(() => live && setOther(null));
    }
    return () => { live = false; };
  }, [id, period, tab, reloadTick]);

  if (error) {
    return (
      <main className={ui.content}>
        <div className={ui.card} style={{ marginTop: 24 }}>
          <ErrorState
            title={error.code === 403 ? 'Outside your book' : error.code === 404 ? 'Customer not found' : "Couldn't load this customer"}
            detail={error.msg}
          />
        </div>
      </main>
    );
  }

  return (
    <main className={ui.content}>
      {detail && meta ? (
        <CustomerHeader header={detail.header} value={detail.value_summary} asOf={meta.as_of}
          lastTransaction={lastTxn} lastTxnLoading={lastTxn === null} />
      ) : (
        <Skeleton height={168} radius={12} />
      )}

      {/* A property client is not a bank customer. Said once, at the top, so the
          empty panels below read as an accurate record rather than a failed load. */}
      {(detail?.header.property_client || detail?.header.insurance_client) && (
        <PropertyClientNotice header={detail.header} />
      )}

      {/* Standing signals — bureau score, credit classification, collateral, CRM funnel,
          servicing RM and identification — as one dense row docked under the hero. Each
          tile shows its answer on the face and opens its full panel in place; stacking
          these as four full-width cards buried the score and the RM below the fold. */}
      {/* Standing signals and accounts held share one row: a customer with one signal
          (just their ID) no longer gets a full-width card for a single number. */}
      <div className={ui.stripRow}>
      {detail && (
        <div className={ui.stripSignals}>
          <SignalStrip
            bio={detail.header.bio}
            bureau={detail.header.credit_bureau}
            crm={detail.header.crm}
            lending={detail.header.lending}
          />
        </div>
      )}

      {/* Current / savings / fixed deposit / … held or not, and loan types. Bank
          customers only: a property or insurance client holds no bank account. */}
      {detail && !detail.header.property_client && !detail.header.insurance_client && (
        <div className={ui.stripAccounts}>
          <SafeSection name="Accounts held">
            <ProductStrip block={insightsFailed ? { status: 'unavailable', data: null } : insights ? insights.products : null} />
          </SafeSection>
        </div>
      )}
      </div>

      <div className={ui.custShell}>
        {/* main column — the domain data, brought up right under the header */}
        <div>
          <DomainTabs active={tab} onChange={(k) => setParam('tab', k)} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: TYPE.lg, fontWeight: 650, letterSpacing: '-0.02em' }}>{(DOMAIN_LABEL[tab] ?? DOMAIN_LABEL.hfcb).title}</div>
              <div style={{ fontSize: TYPE.xs, color: 'var(--ink-3)', marginTop: 2 }}>
                {meta?.as_of ? freshnessLine(meta).replace(/^./, (c) => c.toUpperCase()) : (DOMAIN_LABEL[tab] ?? DOMAIN_LABEL.hfcb).sub}
              </div>
            </div>
            <PeriodFilter value={period} onChange={(p) => setParam('period', p)} />
          </div>

          <div key={tab} className={ui.tabPane}>
            {tab === 'overview' ? (
              <>
                <OverviewView overview={overview} onOpenDomain={(t) => setParam('tab', t)} />
                {detail && !detail.header.property_client && !detail.header.insurance_client && (
                  <SafeSection name="Timeline and peer comparison"><RelationshipPanel custId={id} /></SafeSection>
                )}
              </>
            ) : tab === 'hfcb' ? (
              <HFCBView domain={hfcb} insights={insightsFailed ? undefined : insights}
                        custId={id} latest={meta?.freshness?.transactions ?? meta?.as_of ?? null} />
            ) : (
              <DomainView payload={other} onRetry={() => setReloadTick((n) => n + 1)} />
            )}
          </div>
        </div>

        {/* sticky rail — Next Best Product stays in view; profile & links sit beside
            the data rather than pushing it down the page */}
        <aside className={ui.custRail}>
          {recs ? <RecommendationPanel data={recs} custId={id} layout="stack" />
            : recsFailed ? (
              <div className={ui.card}>
                <ErrorState title="Recommendations unavailable" detail="They could not be worked out just now. Reload the page to try again." />
              </div>
            ) : <Skeleton height={150} radius={12} />}
          {linked && linked.count > 0 && <LinkedParties data={linked} />}
          {/* Related parties ride on the same payload. Different question from the
              panel above: that one is this customer's OTHER customer numbers; this
              one is other people and companies, and the role between them. */}
          <RelatedParties data={linked?.related} />
        </aside>
      </div>
      {/* Fixed bottom-right launcher, so it is found in the same place on every customer. */}
      <AskPanel key={id} custId={id} customerName={detail?.header.identity.name.value ?? null} />
    </main>
  );
}

/** Which date each figure is current to. The sources load on different days, so one
 *  "as of" would be wrong for at least one of them. */
function freshnessLine(meta: { as_of: string; freshness?: Meta['freshness'] }): string {
  const f = meta.freshness;
  if (!f) return `balances as of ${shortDate(meta.as_of)}`;
  const dep = f.deposits ?? meta.as_of;
  const parts = f.loans && f.loans !== dep
    ? [`deposits as of ${shortDate(dep)}`, `loans as of ${shortDate(f.loans)}`]
    : [`balances as of ${shortDate(dep)}`];
  if (f.transactions) parts.push(`transactions to ${shortDate(f.transactions)}`);
  return parts.join(', ');
}
