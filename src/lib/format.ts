// Formatting helpers. All money is KES; figures are compacted for cards and
// shown in full in tables/tooltips. Consistent everywhere so the instrument
// reads as one system.

export function kes(value: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const abs = Math.abs(value);
  const s = sign(value);
  if (opts.compact !== false) {
    // Roll magnitudes up so a book total reads "KES 112.3B", never "KES 112326.8M".
    if (abs >= 1_000_000_000_000) return `${s}KES ${(abs / 1e12).toFixed(abs >= 1e13 ? 1 : 2)}T`;
    if (abs >= 1_000_000_000) return `${s}KES ${(abs / 1e9).toFixed(abs >= 1e10 ? 1 : 2)}B`;
    if (abs >= 1_000_000) return `${s}KES ${(abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2)}M`;
    if (abs >= 1_000) return `${s}KES ${(abs / 1e3).toFixed(0)}K`;
  }
  return `${s}KES ${abs.toLocaleString('en-KE')}`;
}

export function kesFull(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value < 0 ? '-' : ''}KES ${Math.abs(value).toLocaleString('en-KE')}`;
}

function sign(v: number): string {
  return v < 0 ? '-' : '';
}

export function count(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return value.toLocaleString('en-KE');
}

export function pct(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dayMonth(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function monthShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { month: 'short' });
}

function monthYear(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
}

/** Pick an axis tick formatter matched to the visible time span, so the period
 *  filter actually changes the axis granularity: days for short ranges, month
 *  names across a quarter/year, month+year for multi-year. */
export function axisDateFormatter(data: { period?: unknown }[], xKey = 'period'): (v: unknown) => string {
  const times = data
    .map((d) => new Date(String((d as Record<string, unknown>)[xKey])).getTime())
    .filter((t) => !Number.isNaN(t));
  if (times.length < 2) return (v) => dayMonth(String(v));
  const spanDays = (Math.max(...times) - Math.min(...times)) / 86_400_000;
  if (spanDays > 400) return (v) => monthYear(String(v));
  if (spanDays > 75) return (v) => monthShort(String(v));
  return (v) => dayMonth(String(v));
}

/** Format a value by a chart/metric format token. One place so KES/count/pct read
 *  identically across every domain. */
export function fmtValue(value: number | null | undefined, fmt: 'kes' | 'count' | 'pct' | 'KES'): string {
  if (value === null || value === undefined) return '—';
  const f = fmt.toLowerCase();
  if (f === 'kes') return kes(value);
  if (f === 'pct') return pct(value);
  return count(value);
}

/** Map a chart series colorRole (1-based) to a brand series token. */
/** Slot ``role`` of the validated categorical palette (7 colours). A chart with more
 *  categories than that must fold the rest into "Other" (see foldCategories) rather
 *  than reuse a colour - two series in one colour cannot be told apart. */
export function seriesColor(role: number): string {
  const n = ((role - 1) % 7) + 1;
  return `var(--series-${n})`;
}

export const OTHER_COLOR = 'var(--cat-other)';
export const MAX_CATEGORIES = 7;

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

// Words kept upper-case when an ALL-CAPS name is title-cased.
const KEEP_UPPER = new Set(['LTD', 'PLC', 'HFCB', 'HF', 'KCB', 'NCBA', 'SACCO', 'NGO', 'CBK', 'KRA',
  'KPLC', 'LLP', 'EPZ', 'II', 'III', 'IV', 'RM', 'ATM', 'POS', 'USA', 'UK', 'DFS']);

/** Core banking stores names in capitals ("PATRICK NJOGU MURIITHI"), which reads as
 *  shouting on screen. Title-case a name that is entirely upper-case; leave a name with
 *  any lower-case letter as it was typed. Acronyms (LTD, HFCB, words with no vowel) stay. */
export function displayName(name: string | null | undefined): string {
  const s = String(name ?? '').trim();
  if (!s || s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/[a-z0-9&'.]+/g, (w) => {
    const up = w.toUpperCase();
    if (KEEP_UPPER.has(up.replace(/\./g, '')) || !/[AEIOUY]/.test(up)) return up;
    return w.charAt(0).toUpperCase() + w.slice(1);
  });
}

/** Axis tick label: the unit lives in the card title and the tooltip, so a tick is just
 *  a clean compact number ("0", "20K", "1.5M"). "KES 80K" on every tick wrapped onto two
 *  lines in the axis gutter and repeated the same word six times per chart. */
export function axisTick(value: number | null | undefined, fmt: 'kes' | 'count' | 'pct' | 'KES' = 'kes'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  if (fmt.toLowerCase() === 'pct') return pct(value);
  const abs = Math.abs(value);
  const s = value < 0 ? '-' : '';
  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ''));
  if (abs >= 1e12) return `${s}${trim(abs / 1e12)}T`;
  if (abs >= 1e9) return `${s}${trim(abs / 1e9)}B`;
  if (abs >= 1e6) return `${s}${trim(abs / 1e6)}M`;
  if (abs >= 1e4) return `${s}${trim(abs / 1e3)}K`;
  return `${s}${abs.toLocaleString('en-KE')}`;
}

/** Clean axis ticks from 0 to just past ``max``: steps of 1, 2 or 5 x 10^n, about four
 *  to six of them. Recharts' own split of a 2,600 domain gave 650 / 1300 / 1950. */
export function niceTicks(max: number, target = 5): number[] {
  if (!(max > 0)) return [0];
  const raw = max / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) out.push(Math.round(v));
  return out;
}
