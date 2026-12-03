import { db } from '../../db';
import { createRandom } from '../../random';
import { insuranceClaims, payments } from '../billing';

/**
 * Finance dashboard - revenue cycle overview.
 *
 * Built from the same invoices, payments and claims as the Billing pages, using the same rules
 * as the billing overview (`GET /billing`): revenue = invoices issued in range excluding
 * refunded/cancelled, collections = successful payments in range, A/R = open invoice balances.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export const FINANCE_RANGES = { '30d': 30, '90d': 90, '1y': 365 };
export const DEFAULT_FINANCE_RANGE = '30d';

const OPEN_STATUSES = ['pending', 'partial', 'overdue'];
const CLAIM_STAGES = ['submitted', 'pending', 'approved', 'rejected'];
const AGING_BUCKETS = [
  { key: '0-30', label: '0–30 days', min: 0, max: 30 },
  { key: '31-60', label: '31–60 days', min: 31, max: 60 },
  { key: '61-90', label: '61–90 days', min: 61, max: 90 },
  { key: '90+', label: '90+ days', min: 91, max: Infinity },
];
const MAX_PAYERS = 6;
const TOP_ACCOUNTS = 8;
const RECENT_PAYMENTS = 6;
const DSO_WINDOW_DAYS = 90;
const EMPTY_PERIOD = { revenue: 0, collections: 0, collectionRate: 0, avgDaysToPay: null };

const time = (iso) => new Date(iso).getTime();
const sum = (items, pick) => items.reduce((total, item) => total + (Number(pick(item)) || 0), 0);
const round2 = (value) => Math.round(value * 100) / 100;
const round1 = (value) => Math.round(value * 10) / 10;
const daysBetween = (from, to) => Math.max(0, Math.floor((to - from) / DAY_MS));
const percentChange = (current, previous) =>
  previous ? round1(((current - previous) / previous) * 100) : null;

const isRevenueInvoice = (invoice) => !['refunded', 'cancelled'].includes(invoice.status);
const successfulPayments = () => payments.filter((payment) => payment.status === 'success');
const openInvoices = () =>
  db.invoices.filter((invoice) => OPEN_STATUSES.includes(invoice.status) && invoice.balance > 0);

const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

// ---------- Period figures ----------
const periodFigures = (start, end) => {
  const within = (iso) => time(iso) >= start && time(iso) < end;
  const invoices = db.invoices.filter(
    (invoice) => isRevenueInvoice(invoice) && within(invoice.issuedAt),
  );
  const paid = successfulPayments().filter((payment) => within(payment.paidAt));
  const invoiceById = new Map(db.invoices.map((invoice) => [invoice.id, invoice]));
  const daysToPay = paid
    .map((payment) => ({ payment, invoice: invoiceById.get(payment.invoiceId) }))
    .filter(({ invoice }) => invoice)
    .map(({ payment, invoice }) => daysBetween(time(invoice.issuedAt), time(payment.paidAt)));
  const revenue = round2(sum(invoices, (invoice) => invoice.total));
  const collections = round2(sum(paid, (payment) => payment.amount));
  return {
    invoices,
    revenue,
    collections,
    collectionRate: revenue ? round1((collections / revenue) * 100) : 0,
    avgDaysToPay: daysToPay.length
      ? round1(sum(daysToPay, (days) => days) / daysToPay.length)
      : null,
  };
};

// ---------- Revenue vs collections trend ----------
const bucketStart = (date, granularity) => {
  const start = startOfDay(date);
  if (granularity === 'month') start.setDate(1);
  else start.setDate(start.getDate() - start.getDay());
  return start;
};

const nextBucket = (date, granularity) => {
  const next = new Date(date);
  if (granularity === 'month') next.setMonth(next.getMonth() + 1);
  else next.setDate(next.getDate() + 7);
  return next;
};

/** Weekly (30d / 90d) or monthly (1y) buckets - same synthetic back-fill as the billing overview. */
const buildTrend = (from, to, granularity) => {
  const earliestInvoice = Math.min(...db.invoices.map((invoice) => time(invoice.issuedAt)));
  const buckets = [];
  for (
    let cursor = bucketStart(from, granularity);
    cursor.getTime() <= to;
    cursor = nextBucket(cursor, granularity)
  ) {
    const start = cursor.getTime();
    const end = nextBucket(cursor, granularity).getTime();
    const { revenue, collections } = periodFigures(start, end);
    buckets.push({ period: cursor.toISOString(), start, revenue, collections });
  }

  const complete = buckets.filter((bucket) => bucket.start >= earliestInvoice && bucket.revenue);
  const average = complete.length ? sum(complete, (bucket) => bucket.revenue) / complete.length : 0;
  return buckets.map(({ period, start, revenue, collections }) => {
    if (start >= earliestInvoice) return { period, revenue, collections };
    const rnd = createRandom(Math.floor(start / DAY_MS));
    const syntheticRevenue = Math.round(average * rnd.float(0.82, 1.12));
    return {
      period,
      revenue: syntheticRevenue,
      collections: Math.round(syntheticRevenue * rnd.float(0.86, 0.97)),
    };
  });
};

// ---------- Snapshot widgets ----------
const buildAging = (open, now) =>
  AGING_BUCKETS.map(({ key, label, min, max }) => {
    const inBucket = open.filter((invoice) => {
      const age = daysBetween(time(invoice.issuedAt), now);
      return age >= min && age <= max;
    });
    return {
      key,
      bucket: label,
      amount: round2(sum(inBucket, (invoice) => invoice.balance)),
      count: inBucket.length,
    };
  });

const buildPayerMix = (invoices) => {
  const totals = invoices.reduce((acc, invoice) => {
    const payer = invoice.insuranceProvider || 'Self-pay';
    acc[payer] = (acc[payer] ?? 0) + invoice.total;
    return acc;
  }, {});
  const sorted = Object.entries(totals)
    .map(([name, value]) => ({ name, value: round2(value) }))
    .sort((a, b) => b.value - a.value);
  if (sorted.length <= MAX_PAYERS) return sorted;
  const head = sorted.slice(0, MAX_PAYERS - 1);
  const other = round2(sum(sorted.slice(MAX_PAYERS - 1), (entry) => entry.value));
  return [...head, { name: 'Other', value: other }];
};

const buildRevenueByDepartment = (invoices) =>
  Object.values(
    invoices.reduce((acc, invoice) => {
      const department = invoice.departmentName ?? 'Unassigned';
      acc[department] = acc[department] ?? { department, revenue: 0 };
      acc[department].revenue += invoice.total;
      return acc;
    }, {}),
  )
    .map((entry) => ({ ...entry, revenue: round2(entry.revenue) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

const buildClaims = (start, end) => {
  const claims = insuranceClaims.filter(
    (claim) => time(claim.submittedAt) >= start && time(claim.submittedAt) < end,
  );
  const stages = CLAIM_STAGES.map((status) => {
    const inStage = claims.filter((claim) => claim.status === status);
    return {
      status,
      count: inStage.length,
      amount: round2(sum(inStage, (claim) => claim.claimedAmount)),
    };
  });
  const byStatus = Object.fromEntries(stages.map((stage) => [stage.status, stage]));
  const decided = byStatus.approved.count + byStatus.rejected.count;
  return {
    total: claims.length,
    totalAmount: round2(sum(claims, (claim) => claim.claimedAmount)),
    approvedAmount: round2(sum(claims, (claim) => claim.approvedAmount)),
    denialRate: decided ? round1((byStatus.rejected.count / decided) * 100) : 0,
    stages,
  };
};

const buildTopOutstanding = (open, now) =>
  [...open]
    .sort((a, b) => b.balance - a.balance)
    .slice(0, TOP_ACCOUNTS)
    .map((invoice) => ({
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      departmentName: invoice.departmentName,
      payer: invoice.insuranceProvider || 'Self-pay',
      balance: invoice.balance,
      total: invoice.total,
      dueDate: invoice.dueDate,
      daysOverdue: time(invoice.dueDate) < now ? daysBetween(time(invoice.dueDate), now) : 0,
      status: invoice.status,
    }));

const buildRecentPayments = () =>
  [...payments]
    .sort((a, b) => time(b.paidAt) - time(a.paidAt))
    .slice(0, RECENT_PAYMENTS)
    .map(({ id, invoiceNumber, patientName, amount, method, status, paidAt }) => ({
      id,
      invoiceNumber,
      patientName,
      amount,
      method,
      status,
      paidAt,
    }));

/**
 * `GET /dashboards/finance?range=30d|90d|1y`
 * @param {URLSearchParams} searchParams
 */
export const buildFinanceDashboard = (searchParams) => {
  const range = searchParams.get('range') || DEFAULT_FINANCE_RANGE;
  const days = FINANCE_RANGES[range];
  if (!days) {
    throw {
      status: 400,
      message: 'Invalid range',
      errors: [
        {
          field: 'range',
          message: `Range must be one of ${Object.keys(FINANCE_RANGES).join(', ')}`,
        },
      ],
    };
  }

  const now = Date.now();
  const from = now - days * DAY_MS;
  const previousFrom = from - days * DAY_MS;
  const current = periodFigures(from, now + 1);
  // Only compare against a previous period the billing history fully covers.
  const earliestInvoice = Math.min(...db.invoices.map((invoice) => time(invoice.issuedAt)));
  const previous =
    previousFrom >= earliestInvoice - DAY_MS ? periodFigures(previousFrom, from) : EMPTY_PERIOD;
  const open = openInvoices();
  const overdue = open.filter((invoice) => invoice.status === 'overdue');
  const outstanding = round2(sum(open, (invoice) => invoice.balance));
  // DSO always uses trailing 90-day revenue so it is comparable whatever range is selected.
  const dsoRevenue = periodFigures(now - DSO_WINDOW_DAYS * DAY_MS, now + 1).revenue;
  const averageDailyRevenue = dsoRevenue / DSO_WINDOW_DAYS;
  const granularity = range === '1y' ? 'month' : 'week';

  return {
    range,
    from: new Date(from).toISOString(),
    to: new Date(now).toISOString(),
    granularity,
    summary: {
      revenue: current.revenue,
      revenueChange: percentChange(current.revenue, previous.revenue),
      collections: current.collections,
      collectionsChange: percentChange(current.collections, previous.collections),
      collectionRate: current.collectionRate,
      collectionRateChange: previous.revenue
        ? round1(current.collectionRate - previous.collectionRate)
        : null,
      outstanding,
      outstandingCount: open.length,
      overdue: round2(sum(overdue, (invoice) => invoice.balance)),
      overdueCount: overdue.length,
      avgDaysToPay: current.avgDaysToPay,
      avgDaysToPayChange:
        current.avgDaysToPay !== null && previous.avgDaysToPay !== null
          ? round1(current.avgDaysToPay - previous.avgDaysToPay)
          : null,
      dso: averageDailyRevenue ? Math.round(outstanding / averageDailyRevenue) : null,
      dsoWindowDays: DSO_WINDOW_DAYS,
      hasComparison: previous !== EMPTY_PERIOD,
      invoiceCount: current.invoices.length,
    },
    trend: buildTrend(from, now, granularity),
    aging: buildAging(open, now),
    payerMix: buildPayerMix(current.invoices),
    revenueByDepartment: buildRevenueByDepartment(current.invoices),
    claims: buildClaims(from, now + 1),
    topOutstanding: buildTopOutstanding(open, now),
    recentPayments: buildRecentPayments(),
  };
};
