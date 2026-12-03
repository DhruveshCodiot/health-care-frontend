import { http } from 'msw';
import { db } from '../db';
import { createCrudHandlers } from '../crud';
import { insuranceClaims, payments, refunds } from '../data/billing';
import { createRandom } from '../random';
import {
  apiUrl,
  fail,
  isAuthorized,
  latency,
  nextId,
  notFound,
  ok,
  queryCollection,
  unauthorized,
  validationError,
} from '../utils';

// Billing collections join the shared db so other features (e.g. patient profile) can read them.
db.payments = payments;
db.insuranceClaims = insuranceClaims;
db.refunds = refunds;

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS = { '30d': 30, '90d': 90, '1y': 365 };
const OPEN_STATUSES = ['pending', 'partial', 'overdue'];
const CLOSED_STATUSES = ['paid', 'refunded', 'cancelled'];
const PAYMENT_METHODS = ['card', 'cash', 'insurance', 'bank_transfer'];
const METHOD_LABELS = {
  card: 'Card',
  cash: 'Cash',
  insurance: 'Insurance',
  bank_transfer: 'Bank Transfer',
};

const sum = (items, pick) => items.reduce((total, item) => total + (Number(pick(item)) || 0), 0);
const round2 = (value) => Math.round(value * 100) / 100;
const time = (iso) => new Date(iso).getTime();
const percentChange = (current, previous) =>
  previous ? Number((((current - previous) / previous) * 100).toFixed(1)) : null;

const startOfDay = (date) => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const isRevenueInvoice = (invoice) => !['refunded', 'cancelled'].includes(invoice.status);
const successfulPayments = () => payments.filter((payment) => payment.status === 'success');

// ---------- Invoice totals ----------
const normaliseItems = (items = []) =>
  items.map((item) => ({
    description: String(item.description ?? '').trim(),
    quantity: Number(item.quantity) || 0,
    unitPrice: round2(Number(item.unitPrice) || 0),
  }));

const computeTotals = (items, { discountPercent, taxRate, discount, tax }) => {
  const subtotal = round2(sum(items, (item) => item.quantity * item.unitPrice));
  const discountAmount =
    discountPercent !== undefined && discountPercent !== null && discountPercent !== ''
      ? round2((subtotal * Number(discountPercent)) / 100)
      : round2(Number(discount) || 0);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount =
    taxRate !== undefined && taxRate !== null && taxRate !== ''
      ? round2((taxable * Number(taxRate)) / 100)
      : round2(Number(tax) || 0);
  return { subtotal, discount: discountAmount, tax: taxAmount, total: round2(taxable + taxAmount) };
};

const nextInvoiceNumber = () => {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const highest = db.invoices.reduce((max, invoice) => {
    if (!invoice.invoiceNumber?.startsWith(prefix)) return max;
    const numeric = Number(invoice.invoiceNumber.slice(prefix.length));
    return Number.isFinite(numeric) ? Math.max(max, numeric) : max;
  }, 0);
  return `${prefix}${String(highest + 1).padStart(4, '0')}`;
};

const deriveStatus = ({ total, paid, dueDate, status }) => {
  if (status && CLOSED_STATUSES.includes(status) && status !== 'paid') return status;
  if (paid >= total && total > 0) return 'paid';
  if (paid > 0) return 'partial';
  return dueDate && time(dueDate) < startOfDay(new Date()).getTime() ? 'overdue' : 'pending';
};

const validateInvoice = (payload, existing) => {
  const errors = [];
  const isCreate = !existing;
  if (isCreate || 'patientId' in payload) {
    if (!db.patients.some((patient) => patient.id === payload.patientId)) {
      errors.push({ field: 'patientId', message: 'Select a valid patient' });
    }
  }
  if (isCreate || 'items' in payload) {
    const items = normaliseItems(payload.items);
    if (items.length === 0) errors.push({ field: 'items', message: 'Add at least one line item' });
    items.forEach((item, index) => {
      if (!item.description)
        errors.push({ field: `items.${index}.description`, message: 'Description is required' });
      if (item.quantity <= 0)
        errors.push({ field: `items.${index}.quantity`, message: 'Quantity must be at least 1' });
      if (item.unitPrice < 0)
        errors.push({
          field: `items.${index}.unitPrice`,
          message: 'Unit price cannot be negative',
        });
    });
  }
  const issuedAt = payload.issuedAt ?? existing?.issuedAt;
  const dueDate = payload.dueDate ?? existing?.dueDate;
  if (isCreate && !payload.dueDate)
    errors.push({ field: 'dueDate', message: 'Due date is required' });
  if (issuedAt && dueDate && dueDate.slice(0, 10) < issuedAt.slice(0, 10)) {
    errors.push({ field: 'dueDate', message: 'Due date cannot be before the issue date' });
  }
  if (existing && 'items' in payload) {
    const totals = computeTotals(normaliseItems(payload.items), payload);
    if (totals.total < existing.paid) {
      errors.push({
        field: 'items',
        message: 'Invoice total cannot be lower than the amount already paid',
      });
    }
  }
  return errors;
};

const prepareInvoice = (payload, existing) => {
  const patient = db.patients.find((candidate) => candidate.id === payload.patientId);
  const departmentId = payload.departmentId || patient?.departmentId || existing?.departmentId;
  const department = db.departments.find((candidate) => candidate.id === departmentId);
  const items = normaliseItems(payload.items ?? existing?.items);
  const totals = computeTotals(items, payload);
  const paid = existing?.paid ?? 0;
  const issuedAt = payload.issuedAt
    ? new Date(payload.issuedAt).toISOString()
    : new Date().toISOString();
  const dueDate = payload.dueDate ? new Date(payload.dueDate).toISOString() : existing?.dueDate;
  const invoice = {
    invoiceNumber: existing?.invoiceNumber ?? nextInvoiceNumber(),
    patientId: patient?.id ?? payload.patientId,
    patientName: patient?.name ?? existing?.patientName ?? '—',
    departmentId: department?.id ?? departmentId ?? null,
    departmentName: department?.name ?? existing?.departmentName ?? '—',
    items,
    ...totals,
    discountPercent: payload.discountPercent ?? existing?.discountPercent ?? null,
    taxRate: payload.taxRate ?? existing?.taxRate ?? null,
    paid,
    balance: round2(totals.total - paid),
    paymentMethod: existing?.paymentMethod ?? null,
    insuranceProvider: patient?.insuranceProvider ?? existing?.insuranceProvider ?? null,
    notes: String(payload.notes ?? existing?.notes ?? '').trim(),
    issuedAt,
    dueDate,
  };
  return { ...invoice, status: deriveStatus({ ...invoice, status: existing?.status }) };
};

// ---------- Overview ----------
const bucketStart = (date, granularity) => {
  const start = startOfDay(date);
  if (granularity === 'month') {
    start.setDate(1);
    return start;
  }
  start.setDate(start.getDate() - start.getDay());
  return start;
};

const nextBucket = (date, granularity) => {
  const next = new Date(date);
  if (granularity === 'month') next.setMonth(next.getMonth() + 1);
  else next.setDate(next.getDate() + 7);
  return next;
};

const buildRevenueTrend = (from, to, granularity) => {
  const earliestInvoice = Math.min(...db.invoices.map((invoice) => time(invoice.issuedAt)));
  const buckets = [];
  for (
    let cursor = bucketStart(from, granularity);
    cursor.getTime() <= to;
    cursor = nextBucket(cursor, granularity)
  ) {
    const start = cursor.getTime();
    const end = nextBucket(cursor, granularity).getTime();
    const billed = sum(
      db.invoices.filter(
        (invoice) =>
          isRevenueInvoice(invoice) &&
          time(invoice.issuedAt) >= start &&
          time(invoice.issuedAt) < end,
      ),
      (invoice) => invoice.total,
    );
    const collected = sum(
      successfulPayments().filter(
        (payment) => time(payment.paidAt) >= start && time(payment.paidAt) < end,
      ),
      (payment) => payment.amount,
    );
    buckets.push({ label: cursor.toISOString().slice(0, 10), start, billed, collected });
  }

  // Seeded invoices cover ~4 months; older months get a stable synthetic history at the same run-rate.
  const complete = buckets.filter((bucket) => bucket.start >= earliestInvoice && bucket.billed > 0);
  const averageBilled = complete.length
    ? sum(complete, (bucket) => bucket.billed) / complete.length
    : 0;
  return buckets.map(({ label, start, billed, collected }) => {
    if (start >= earliestInvoice)
      return { label, billed: round2(billed), collected: round2(collected) };
    const rnd = createRandom(Math.floor(start / DAY_MS));
    const syntheticBilled = Math.round(averageBilled * rnd.float(0.82, 1.12));
    return {
      label,
      billed: syntheticBilled,
      collected: Math.round(syntheticBilled * rnd.float(0.86, 0.97)),
    };
  });
};

const buildOverview = (range) => {
  const days = RANGE_DAYS[range] ?? RANGE_DAYS['30d'];
  const now = Date.now();
  const from = now - days * DAY_MS;
  const previousFrom = from - days * DAY_MS;
  const within = (iso, start, end) => time(iso) >= start && time(iso) < end;

  const currentInvoices = db.invoices.filter(
    (invoice) => isRevenueInvoice(invoice) && within(invoice.issuedAt, from, now + 1),
  );
  const previousInvoices = db.invoices.filter(
    (invoice) => isRevenueInvoice(invoice) && within(invoice.issuedAt, previousFrom, from),
  );
  const currentPayments = successfulPayments().filter((payment) =>
    within(payment.paidAt, from, now + 1),
  );
  const previousPayments = successfulPayments().filter((payment) =>
    within(payment.paidAt, previousFrom, from),
  );

  const openInvoices = db.invoices.filter(
    (invoice) => OPEN_STATUSES.includes(invoice.status) && invoice.balance > 0,
  );
  const overdueInvoices = openInvoices.filter((invoice) => invoice.status === 'overdue');

  const totalRevenue = sum(currentInvoices, (invoice) => invoice.total);
  const collected = sum(currentPayments, (payment) => payment.amount);

  const byDepartment = Object.values(
    currentInvoices.reduce((acc, invoice) => {
      const key = invoice.departmentName ?? 'Unassigned';
      acc[key] = acc[key] ?? { department: key, revenue: 0 };
      acc[key].revenue += invoice.total;
      return acc;
    }, {}),
  )
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const byPaymentMethod = PAYMENT_METHODS.map((method) => ({
    name: METHOD_LABELS[method],
    value: sum(
      currentPayments.filter((payment) => payment.method === method),
      (payment) => payment.amount,
    ),
  })).filter((entry) => entry.value > 0);

  const granularity = range === '1y' ? 'month' : 'week';

  return {
    range,
    from: new Date(from).toISOString(),
    to: new Date(now).toISOString(),
    granularity,
    summary: {
      totalRevenue,
      revenueChange: percentChange(
        totalRevenue,
        sum(previousInvoices, (invoice) => invoice.total),
      ),
      collected,
      collectedChange: percentChange(
        collected,
        sum(previousPayments, (payment) => payment.amount),
      ),
      collectionRate: totalRevenue ? Number(((collected / totalRevenue) * 100).toFixed(1)) : 0,
      outstanding: sum(openInvoices, (invoice) => invoice.balance),
      outstandingCount: openInvoices.length,
      overdue: sum(overdueInvoices, (invoice) => invoice.balance),
      overdueCount: overdueInvoices.length,
      invoiceCount: currentInvoices.length,
      claimsCount: insuranceClaims.length,
      openClaimsCount: insuranceClaims.filter((claim) =>
        ['submitted', 'pending'].includes(claim.status),
      ).length,
      refundsCount: refunds.length,
    },
    revenueTrend: buildRevenueTrend(from, now, granularity),
    byDepartment,
    byPaymentMethod,
    recentInvoices: [...db.invoices]
      .sort((a, b) => time(b.issuedAt) - time(a.issuedAt))
      .slice(0, 6),
  };
};

// ---------- Payments summary ----------
const buildPaymentSummary = () => {
  const today = startOfDay(new Date()).getTime();
  const monthStart = new Date(today);
  monthStart.setDate(1);
  const thisMonth = (iso) => time(iso) >= monthStart.getTime();
  const totals = (items) => ({ amount: sum(items, (item) => item.amount), count: items.length });

  return {
    today: totals(successfulPayments().filter((payment) => time(payment.paidAt) >= today)),
    month: totals(successfulPayments().filter((payment) => thisMonth(payment.paidAt))),
    refunds: totals(
      refunds.filter(
        (refund) =>
          refund.status === 'completed' && thisMonth(refund.processedAt ?? refund.requestedAt),
      ),
    ),
    failed: totals(
      payments.filter((payment) => payment.status === 'failed' && thisMonth(payment.paidAt)),
    ),
  };
};

// ---------- Record payment ----------
const validatePayment = (payload, invoice) => {
  const errors = [];
  const amount = Number(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0)
    errors.push({ field: 'amount', message: 'Enter an amount greater than zero' });
  else if (round2(amount) > round2(invoice.balance)) {
    errors.push({ field: 'amount', message: 'Amount cannot exceed the outstanding balance' });
  }
  if (!PAYMENT_METHODS.includes(payload.method))
    errors.push({ field: 'method', message: 'Select a payment method' });
  const paidAt = payload.paidAt ? new Date(payload.paidAt) : null;
  if (!paidAt || Number.isNaN(paidAt.getTime()))
    errors.push({ field: 'paidAt', message: 'Payment date is required' });
  else if (paidAt.getTime() > Date.now() + DAY_MS)
    errors.push({ field: 'paidAt', message: 'Payment date cannot be in the future' });
  return errors;
};

const recordPaymentHandler = http.post(
  apiUrl('/billing/invoices/:id/payments'),
  async ({ request, params }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const index = db.invoices.findIndex((invoice) => invoice.id === params.id);
    if (index < 0) return notFound('Invoice');
    const invoice = db.invoices[index];
    if (['refunded', 'cancelled'].includes(invoice.status) || invoice.balance <= 0) {
      return fail(409, 'This invoice cannot accept further payments.');
    }
    const payload = await request.json();
    const errors = validatePayment(payload, invoice);
    if (errors.length) return validationError(errors);

    const amount = round2(Number(payload.amount));
    const now = new Date().toISOString();
    const paidAtDate = new Date(payload.paidAt);
    const paidAt =
      payload.paidAt?.length === 10
        ? new Date(`${payload.paidAt}T${now.slice(11)}`).toISOString()
        : paidAtDate.toISOString();
    const payment = {
      id: nextId(payments, 'PAY-', 30000),
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      departmentId: invoice.departmentId,
      departmentName: invoice.departmentName,
      amount,
      method: payload.method,
      reference: String(payload.reference ?? '').trim(),
      notes: String(payload.notes ?? '').trim(),
      status: 'success',
      paidAt,
      createdAt: now,
      updatedAt: now,
    };
    payments.unshift(payment);

    const paid = round2(invoice.paid + amount);
    const updated = {
      ...invoice,
      paid,
      balance: round2(invoice.total - paid),
      paymentMethod: payload.method,
      updatedAt: now,
    };
    updated.status = deriveStatus({ ...updated, status: invoice.status });
    db.invoices[index] = updated;

    return ok(
      { invoice: updated, payment },
      { status: 201, message: 'Payment recorded successfully' },
    );
  },
);

const listHandler = (path, collection, options) =>
  http.get(apiUrl(path), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const { searchParams } = new URL(request.url);
    const { data, meta } = queryCollection(collection(), searchParams, options);
    return ok(data, { meta });
  });

export const billingHandlers = [
  http.get(apiUrl('/billing'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const range = new URL(request.url).searchParams.get('range') ?? '30d';
    return ok(buildOverview(range), { message: 'Billing overview fetched successfully' });
  }),

  http.get(apiUrl('/billing/lookups'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    return ok({
      patients: [...db.patients]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ id, name, departmentId, departmentName, insuranceProvider }) => ({
          id,
          name,
          departmentId,
          departmentName,
          insuranceProvider,
        })),
      departments: db.departments.map(({ id, name }) => ({ id, name })),
    });
  }),

  listHandler('/billing/insurance', () => insuranceClaims, {
    searchFields: ['id', 'invoiceNumber', 'patientName', 'provider', 'policyNumber'],
    filterFields: ['status', 'provider', 'patientId'],
    dateField: 'submittedAt',
    defaultSort: { field: 'submittedAt', order: 'desc' },
  }),

  listHandler('/billing/refunds', () => refunds, {
    searchFields: ['id', 'invoiceNumber', 'patientName', 'reason'],
    filterFields: ['status', 'patientId'],
    dateField: 'requestedAt',
    defaultSort: { field: 'requestedAt', order: 'desc' },
  }),

  listHandler(
    '/billing/outstanding',
    () =>
      db.invoices.filter(
        (invoice) => OPEN_STATUSES.includes(invoice.status) && invoice.balance > 0,
      ),
    {
      searchFields: ['invoiceNumber', 'patientName', 'id'],
      filterFields: ['status', 'departmentId'],
      defaultSort: { field: 'dueDate', order: 'asc' },
    },
  ),

  http.get(apiUrl('/billing/payments/summary'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    return ok(buildPaymentSummary());
  }),

  recordPaymentHandler,

  ...createCrudHandlers('/billing/payments', payments, {
    entity: 'Payment',
    idPrefix: 'PAY-',
    idBase: 30000,
    searchFields: ['id', 'invoiceNumber', 'patientName', 'reference'],
    filterFields: ['status', 'method', 'invoiceId', 'patientId'],
    dateField: 'paidAt',
    defaultSort: { field: 'paidAt', order: 'desc' },
  }),

  ...createCrudHandlers('/billing/invoices', db.invoices, {
    entity: 'Invoice',
    idPrefix: 'INV-',
    idBase: 20000,
    searchFields: ['invoiceNumber', 'patientName', 'id'],
    filterFields: ['status', 'departmentId', 'patientId'],
    dateField: 'issuedAt',
    defaultSort: { field: 'issuedAt', order: 'desc' },
    validate: validateInvoice,
    prepare: prepareInvoice,
  }),
];
