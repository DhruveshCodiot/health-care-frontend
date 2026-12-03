import { Banknote, CircleDollarSign, Hourglass, Percent, Wallet } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';

/**
 * Pure selectors and formatters for the Finance dashboard.
 * Components stay presentational: everything they display is derived here.
 */

export const FINANCE_RANGE_OPTIONS = Object.freeze([
  { key: '30d', label: '30 Days', days: 30 },
  { key: '90d', label: '90 Days', days: 90 },
  { key: '1y', label: '12 Months', days: 365 },
]);
export const DEFAULT_FINANCE_RANGE = '30d';

/** Unknown `?range=` values fall back to the default instead of erroring. */
export const normalizeFinanceRange = (value) =>
  FINANCE_RANGE_OPTIONS.some((option) => option.key === value) ? value : DEFAULT_FINANCE_RANGE;

export const getRangeOption = (range) =>
  FINANCE_RANGE_OPTIONS.find((option) => option.key === range) ?? FINANCE_RANGE_OPTIONS[0];

export const PAYMENT_METHOD_LABELS = Object.freeze({
  card: 'Card',
  cash: 'Cash',
  insurance: 'Insurance',
  bank_transfer: 'Bank transfer',
});

// ---------- Formatters ----------
export const formatMoney = (value) => formatCurrency(value);
export const formatMoneyCompact = (value) => formatCurrency(value, { compact: true });

/** Axis / tick label for a trend bucket. */
export const getPeriodFormatter = (granularity) =>
  granularity === 'month'
    ? (value) => formatDate(value, 'monthYear')
    : (value) => formatDate(value, 'dayMonth');

export const formatRangeSubtitle = (data) => {
  if (!data) return 'Revenue cycle performance';
  const option = getRangeOption(data.range);
  const label = option.days === 365 ? 'Last 12 months' : `Last ${option.days} days`;
  return `${label} · ${formatDate(data.from, 'dayMonth')} – ${formatDate(data.to)}`;
};

const trendTypeFor = (change) => (change > 0 ? 'up' : change < 0 ? 'down' : 'neutral');
const hasValue = (value) => value !== null && value !== undefined;

const percentTrend = (change) =>
  hasValue(change)
    ? { trend: formatPercent(change, { signed: true }), trendType: trendTypeFor(change) }
    : {};

const signed = (value, unit) => `${value > 0 ? '+' : ''}${Number(value).toFixed(1)} ${unit}`;

// ---------- KPIs ----------
/** StatCard props for the five revenue-cycle KPIs. */
export const buildFinanceKpis = (summary, range) => {
  if (!summary) return [];
  const option = getRangeOption(range);
  const comparison =
    option.days === 365 ? 'vs previous 12 months' : `vs previous ${option.days} days`;
  const noComparison = 'no comparable prior period';
  const describe = (change) => (hasValue(change) ? comparison : noComparison);

  return [
    {
      key: 'revenue',
      title: 'Revenue',
      value: formatMoneyCompact(summary.revenue),
      ...percentTrend(summary.revenueChange),
      description: describe(summary.revenueChange),
      icon: CircleDollarSign,
      tone: 'primary',
    },
    {
      key: 'collections',
      title: 'Collections',
      value: formatMoneyCompact(summary.collections),
      ...percentTrend(summary.collectionsChange),
      description: describe(summary.collectionsChange),
      icon: Banknote,
      tone: 'success',
    },
    {
      key: 'collectionRate',
      title: 'Collection Rate',
      value: formatPercent(summary.collectionRate),
      ...(hasValue(summary.collectionRateChange)
        ? {
            trend: signed(summary.collectionRateChange, 'pts'),
            trendType: trendTypeFor(summary.collectionRateChange),
          }
        : {}),
      description: describe(summary.collectionRateChange),
      icon: Percent,
      tone: 'info',
    },
    {
      key: 'outstanding',
      title: 'Outstanding A/R',
      value: formatMoneyCompact(summary.outstanding),
      description: `${formatNumber(summary.outstandingCount)} open · ${formatMoneyCompact(
        summary.overdue,
      )} overdue`,
      icon: Wallet,
      tone: 'warning',
    },
    {
      key: 'daysToPay',
      title: 'Avg Days to Pay',
      value: hasValue(summary.avgDaysToPay) ? `${summary.avgDaysToPay} days` : '—',
      ...(hasValue(summary.avgDaysToPayChange)
        ? {
            trend: signed(summary.avgDaysToPayChange, 'days'),
            trendType: trendTypeFor(summary.avgDaysToPayChange),
            // Getting paid faster is the good direction.
            trendIsGood: summary.avgDaysToPayChange <= 0,
          }
        : {}),
      description: hasValue(summary.dso) ? `DSO ${summary.dso} days` : undefined,
      icon: Hourglass,
      tone: 'purple',
    },
  ];
};

// ---------- Charts ----------
export const REVENUE_TREND_SERIES = Object.freeze([
  { key: 'revenue', label: 'Revenue' },
  { key: 'collections', label: 'Collections' },
]);

export const AGING_SERIES = Object.freeze([{ key: 'amount', label: 'Outstanding balance' }]);

export const DEPARTMENT_SERIES = Object.freeze([{ key: 'revenue', label: 'Revenue' }]);

export const summarizeAging = (aging = []) => {
  const total = aging.reduce((sum, bucket) => sum + bucket.amount, 0);
  const count = aging.reduce((sum, bucket) => sum + bucket.count, 0);
  const over90 = aging.find((bucket) => bucket.key === '90+')?.amount ?? 0;
  return { total, count, over90, over90Share: total ? Math.round((over90 / total) * 100) : 0 };
};

export const sumValues = (items = [], key = 'value') =>
  items.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);

// ---------- Claims ----------
/** Denial rates at or above this (%) are flagged. */
export const DENIAL_RATE_WARNING = 10;

export const getDenialVariant = (rate) => (rate >= DENIAL_RATE_WARNING ? 'danger' : 'success');

export const buildClaimStages = (claims) =>
  (claims?.stages ?? []).map((stage) => ({
    ...stage,
    share: claims.total ? Math.round((stage.count / claims.total) * 100) : 0,
  }));

// ---------- Tables / lists ----------
/** Deep link into the invoices list, which reads `?search=`. */
export const getInvoiceSearchLink = (invoiceNumber) =>
  `${ROUTES.BILLING_INVOICES}?${new URLSearchParams({ search: invoiceNumber })}`;

export const formatDaysOverdue = (days) => {
  if (!days) return 'Not yet due';
  return `${formatNumber(days)} ${days === 1 ? 'day' : 'days'}`;
};

export const buildPaymentRows = (payments = []) =>
  payments.map((payment) => ({
    id: payment.id,
    title: payment.patientName,
    subtitle: `${payment.invoiceNumber} · ${PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}`,
    meta: formatDate(payment.paidAt, 'dateTime'),
    amount: formatMoney(payment.amount),
    status: payment.status,
    avatarName: payment.patientName,
  }));
