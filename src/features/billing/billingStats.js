import { AlertTriangle, Ban, CalendarDays, Clock, DollarSign, Undo2, Wallet } from 'lucide-react';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/formatCurrency';

const COMPACT_THRESHOLD = 100_000;

/** Large KPI amounts are compacted ($1.2M); smaller ones keep full precision. */
export const formatKpiAmount = (amount) =>
  formatCurrency(amount, { compact: Math.abs(Number(amount) || 0) >= COMPACT_THRESHOLD });

const toTrend = (change) => {
  if (change === null || change === undefined) return {};
  return {
    trend: `${formatPercent(change, { signed: true })} vs previous period`,
    trendType: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral',
  };
};

export const pluralise = (count, noun) => `${formatNumber(count)} ${noun}${count === 1 ? '' : 's'}`;

/** Overview KPI card descriptors derived from `overview.summary`. */
export const buildBillingStats = (summary = {}) => [
  {
    key: 'revenue',
    title: 'Total Revenue',
    value: formatKpiAmount(summary.totalRevenue ?? 0),
    icon: DollarSign,
    tone: 'primary',
    description: pluralise(summary.invoiceCount ?? 0, 'invoice'),
    ...toTrend(summary.revenueChange),
  },
  {
    key: 'collected',
    title: 'Collected',
    value: formatKpiAmount(summary.collected ?? 0),
    icon: Wallet,
    tone: 'success',
    description: `${formatPercent(summary.collectionRate ?? 0)} collection rate`,
    ...toTrend(summary.collectedChange),
  },
  {
    key: 'outstanding',
    title: 'Outstanding',
    value: formatKpiAmount(summary.outstanding ?? 0),
    icon: Clock,
    tone: 'warning',
    description: pluralise(summary.outstandingCount ?? 0, 'open invoice'),
  },
  {
    key: 'overdue',
    title: 'Overdue',
    value: formatKpiAmount(summary.overdue ?? 0),
    icon: AlertTriangle,
    tone: 'danger',
    description: pluralise(summary.overdueCount ?? 0, 'overdue invoice'),
  },
];

/** Payments page KPI card descriptors from `GET /billing/payments/summary`. */
export const buildPaymentStats = (summary = {}) => {
  const { today = {}, month = {}, refunds = {}, failed = {} } = summary;
  return [
    {
      key: 'today',
      title: "Today's Collections",
      value: formatKpiAmount(today.amount ?? 0),
      icon: Wallet,
      tone: 'success',
      description: pluralise(today.count ?? 0, 'payment'),
    },
    {
      key: 'month',
      title: 'This Month',
      value: formatKpiAmount(month.amount ?? 0),
      icon: CalendarDays,
      tone: 'primary',
      description: pluralise(month.count ?? 0, 'payment'),
    },
    {
      key: 'refunds',
      title: 'Refunds',
      value: formatKpiAmount(refunds.amount ?? 0),
      icon: Undo2,
      tone: 'purple',
      description: `${pluralise(refunds.count ?? 0, 'refund')} this month`,
    },
    {
      key: 'failed',
      title: 'Failed Payments',
      value: formatNumber(failed.count ?? 0),
      icon: Ban,
      tone: 'danger',
      description: `${formatCurrency(failed.amount ?? 0)} declined this month`,
    },
  ];
};
