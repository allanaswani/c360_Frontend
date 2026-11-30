'use client';

import type { CustomerInsights as InsightsData, HFCBDomain } from '@/lib/types';
import { CustomerInsights } from './CustomerInsights';
import { StatementCard } from './StatementCard';
import { SafeSection } from './SafeSection';
import { count, kes } from '@/lib/format';
import { Card } from './Card';
import { StatStrip, type Stat } from './StatStrip';
import { DataTable, HEADERS } from './DataTable';
import { TableExport } from './ExportMenu';
import { DisbursementBalance } from './charts/DisbursementBalance';
import { LineSeriesChart } from './charts/LineSeriesChart';
import { TransactionTrend } from './charts/TransactionTrend';
import type { Series } from '@/lib/types';
import { ProductHoldingsBar } from './charts/ProductHoldingsBar';
import { PartToWhole } from './charts/PartToWhole';
import { EmptyState, Skeleton } from './States';
import ui from './ui.module.css';

// Fixed channel identity colours (were bespoke to the channel donut).
// One fixed colour per channel from the validated palette. Mobile and Whizz / M-Pesa
// used to share teal (two channels, one colour), and Agent wore the status coral.
const CHANNEL_COLOR: Record<string, string> = {
  'Whizz / M-Pesa': 'var(--cat-1)', 'M-Pesa, till & PesaLink': 'var(--cat-2)',
  Branch: 'var(--cat-3)', ATM: 'var(--cat-4)', Online: 'var(--cat-5)',
  Mobile: 'var(--cat-6)', Cheque: 'var(--cat-7)',
  Internet: 'var(--cat-other)', Agent: 'var(--cat-other)',
};

export function HFCBView({ domain, insights, custId, latest }: {
  domain: HFCBDomain | null;
  /** null while loading; undefined when the insights request failed outright. */
  insights?: InsightsData | null;
  custId: string;
  /** Newest posting in the ledger - the statement's default end date. */
  latest: string | null;
}) {
  if (!domain) return <HFCBSkeleton />;

  const m = domain.metrics;
  const netTone = (m.net_position.value as number) >= 0 ? 'pos' : 'neg';
  const ltd = m.loan_to_deposit;
  const ltdValue = ltd.value != null ? `${(ltd.value as number).toFixed(2)}×` : (ltd.label ?? 'n/a');
  const stats: Stat[] = [
    { label: 'Net position', countTo: m.net_position.value as number, fmt: (n) => kes(n), value: kes(m.net_position.value as number), lead: true, tone: netTone, meta: 'deposits − loans', status: m.net_position.status },
    { label: 'Deposits', countTo: m.total_deposits.value as number, fmt: (n) => kes(n), value: kes(m.total_deposits.value as number), status: m.total_deposits.status },
    { label: 'Loans', countTo: m.total_loans.value as number, fmt: (n) => kes(n), value: kes(m.total_loans.value as number), status: m.total_loans.status },
    { label: 'Loan-to-deposit', value: ltdValue, status: ltd.status, meta: ltd.note ?? 'loans ÷ deposits' },
    { label: 'Active channels', countTo: m.active_channels.value as number, fmt: (n) => count(Math.round(n)), value: count(m.active_channels.value as number), status: m.active_channels.status, meta: 'channels used this period' },
    { label: 'Products', countTo: m.products_held.value as number, fmt: (n) => count(Math.round(n)), value: count(m.products_held.value as number), status: m.products_held.status },
  ];

  // Relationship economics — AUM / profitability / loan status (reporting Postgres),
  // shown 'Not sourced' honestly where the feed isn't wired rather than a fake figure.
  const isNum = (v: unknown): v is number => typeof v === 'number';
  const eco: Stat[] = [
    {
      label: 'AUM', lead: true, status: m.aum.status, meta: 'assets under management',
      value: isNum(m.aum.value) ? kes(m.aum.value) : 'Not sourced',
      ...(isNum(m.aum.value) ? { countTo: m.aum.value, fmt: (n: number) => kes(n) } : {}),
    },
    {
      label: 'Profitability', status: m.profitability.status, meta: 'net contribution',
      value: isNum(m.profitability.value) ? kes(m.profitability.value) : 'Not sourced',
      tone: isNum(m.profitability.value) ? (m.profitability.value >= 0 ? 'pos' : 'neg') : undefined,
      ...(isNum(m.profitability.value) ? { countTo: m.profitability.value, fmt: (n: number) => kes(n) } : {}),
    },
    {
      label: 'Loan status', status: m.npl_status.status,
      value: (m.npl_status.value as string | null) ?? 'Not sourced',
      tone: m.npl_status.value === 'Non-performing' ? 'neg' : m.npl_status.value === 'Performing' ? 'pos' : undefined,
    },
    {
      label: 'Revenue', status: m.revenue.status, meta: 'net, this year',
      value: isNum(m.revenue.value) ? kes(m.revenue.value) : 'Not on record',
      ...(isNum(m.revenue.value) ? { countTo: m.revenue.value, fmt: (n: number) => kes(n) } : {}),
    },
  ];

  const balance = domain.charts.balance_trend;
  const disb = domain.charts.disbursement_vs_balance;
  const holdings = domain.charts.product_holdings;
  const txn = domain.charts.transaction_trend;
  const channel = domain.charts.channel_usage;

  return (
    <div className="fadeUp">
      {/* One strip. A tile whose only content is "Not sourced" (AUM, profitability
          until their feed is wired) is left out - two of four big tiles said nothing. */}
      <StatStrip stats={[...stats, ...eco.filter((x) => x.value !== 'Not sourced')]} />

      {insights === undefined ? (
        <div className={`${ui.card}`} style={{ padding: 8, marginTop: 12 }}>
          <EmptyState title="Products, facilities and activity could not be loaded">
            Reload the page to try again. The figures above are unaffected.
          </EmptyState>
        </div>
      ) : (
        <SafeSection name="Products, cash flow and activity"><CustomerInsights data={insights} /></SafeSection>
      )}

      <div className={ui.chartGrid}>
        <Card
          title="Deposit vs loan balance"
          question={balance.question}
          status={balance.series?.[0]?.status}
          note={balance.series?.[0]?.note}
        >
          <LineSeriesChart
            data={mergeBalance(balance.series ?? [])}
            series={[
              { name: 'Deposit balance', dataKey: 'deposits', colorRole: 1 },
              { name: 'Loan balance', dataKey: 'loans', colorRole: 2 },
            ]}
            fmt="kes"
            height={180}
          />
        </Card>

        <Card
          title="Loan disbursement vs balance"
          question={disb.question}
          status={disb.series?.[0]?.status}
          note={disb.series?.[0]?.note}
        >
          {disb.empty_reason ? (
            <EmptyState title="No active lending">{disb.empty_reason}</EmptyState>
          ) : (
            <DisbursementBalance disbursed={disb.series![0]} balance={disb.series![1]} />
          )}
        </Card>

        <Card title="Product holdings" question={holdings.question} status={holdings.status}>
          {holdings.bars && holdings.bars.length > 0 ? (
            <ProductHoldingsBar bars={holdings.bars} />
          ) : (
            <EmptyState title="No active products" />
          )}
        </Card>

        <Card title="Channel usage" question={channel.question} status={channel.status} note={channel.note}>
          {channel.slices && channel.slices.length > 0 ? (
            <PartToWhole
              fmt="pct"
              data={channel.slices.map((c) => ({ label: c.channel, value: c.share }))}
              colors={channel.slices.map((c) => CHANNEL_COLOR[c.channel] ?? 'var(--cat-other)')}
            />
          ) : (
            <EmptyState title="No channel activity" />
          )}
        </Card>

        <Card className={ui.spanFull} title="Transaction trend" question={txn.question} status={txn.series?.[0]?.status} note={txn.series?.[0]?.note}>
          {txn.series?.[0]?.points.length ? <TransactionTrend series={txn.series[0]} /> : <EmptyState title="No transactions in this period" />}
        </Card>
      </div>

      <div className={ui.chartGrid}>
        <Card title="Product uptake" status={domain.tables.product_uptake.status}
              right={<TableExport title="Product uptake" block={domain.tables.product_uptake} headers={HEADERS} />}>
          <DataTable block={domain.tables.product_uptake} />
        </Card>
        <Card title="Recent transactions" status={domain.tables.recent_transactions.status} note={domain.tables.recent_transactions.note}
              right={<TableExport title="Recent transactions" block={domain.tables.recent_transactions} headers={HEADERS} />}>
          <DataTable block={domain.tables.recent_transactions} flow />
        </Card>
        <SafeSection name="The statement"><StatementCard custId={custId} latest={latest} /></SafeSection>
      </div>
    </div>
  );
}

/** Merge two balance Series ([{period, balance}]) into rows for LineSeriesChart. */
function mergeBalance(series: Series[]): Record<string, number | string>[] {
  const map = new Map<string, Record<string, number | string>>();
  const keys: Record<string, string> = { deposits: 'deposits', loans: 'loans' };
  for (const s of series) {
    const dk = keys[s.key] ?? s.key;
    for (const p of s.points) {
      const period = String(p.period);
      const row = map.get(period) ?? { period };
      row[dk] = Number(p.balance);
      map.set(period, row);
    }
  }
  return [...map.values()].sort((a, b) => String(a.period).localeCompare(String(b.period)));
}

function HFCBSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Skeleton height={92} radius={12} />
      <Skeleton height={272} radius={12} />
      <div className={ui.chartGrid}>
        <Skeleton height={220} radius={12} />
        <Skeleton height={220} radius={12} />
      </div>
    </div>
  );
}
