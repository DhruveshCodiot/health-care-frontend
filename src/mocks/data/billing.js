import { createRandom } from '../random';
import { invoices, patients } from './people';

/**
 * Billing collections derived from the seeded invoices so every figure reconciles:
 * the sum of successful payments for an invoice always equals `invoice.paid`.
 */
const rnd = createRandom(4242);
const DAY_MS = 24 * 60 * 60 * 1000;

const daysSince = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS));

/** A date between `iso` and now (never in the future), with business-hours time. */
const dateAfter = (iso, maxDays = 30) => {
  const offset = Math.min(daysSince(iso), rnd.int(0, maxDays));
  const date = new Date(new Date(iso).getTime() + offset * DAY_MS);
  date.setHours(rnd.int(8, 18), rnd.pick([0, 10, 20, 30, 40, 50]), 0, 0);
  return date.getTime() > Date.now() ? new Date().toISOString() : date.toISOString();
};

const referenceFor = (method) => {
  const digits = String(rnd.int(10000000, 99999999));
  switch (method) {
    case 'card':
      return `TXN-${digits}`;
    case 'bank_transfer':
      return `BT-${digits}`;
    case 'insurance':
      return `EOB-${digits}`;
    default:
      return `RCPT-${digits.slice(0, 6)}`;
  }
};

const patientById = new Map(patients.map((patient) => [patient.id, patient]));

const basePayment = (invoice) => ({
  invoiceId: invoice.id,
  invoiceNumber: invoice.invoiceNumber,
  patientId: invoice.patientId,
  patientName: invoice.patientName,
  departmentId: invoice.departmentId,
  departmentName: invoice.departmentName,
});

// ---------- Payments ----------
const paymentDrafts = invoices.flatMap((invoice) => {
  const drafts = [];
  const method = invoice.paymentMethod ?? 'card';

  if (invoice.status === 'paid') {
    const split = invoice.total > 2000 && rnd.bool(0.4);
    const first = split ? Math.round(invoice.total * rnd.float(0.3, 0.6)) : invoice.total;
    drafts.push({
      ...basePayment(invoice),
      amount: first,
      method,
      status: 'success',
      paidAt: dateAfter(invoice.issuedAt, 20),
    });
    if (split) {
      drafts.push({
        ...basePayment(invoice),
        amount: invoice.total - first,
        method: rnd.pick(['card', 'insurance', 'bank_transfer']),
        status: 'success',
        paidAt: dateAfter(invoice.issuedAt, 35),
      });
    }
  }

  if (invoice.status === 'partial' && invoice.paid > 0) {
    drafts.push({
      ...basePayment(invoice),
      amount: invoice.paid,
      method,
      status: 'success',
      paidAt: dateAfter(invoice.issuedAt, 20),
    });
  }

  if (invoice.status === 'refunded') {
    drafts.push({
      ...basePayment(invoice),
      amount: invoice.total,
      method,
      status: 'refunded',
      paidAt: dateAfter(invoice.issuedAt, 10),
    });
  }

  if (['pending', 'overdue', 'partial'].includes(invoice.status) && rnd.bool(0.18)) {
    drafts.push({
      ...basePayment(invoice),
      amount: invoice.balance,
      method: rnd.pick(['card', 'bank_transfer']),
      status: rnd.bool(0.65) ? 'failed' : 'pending',
      paidAt: dateAfter(invoice.issuedAt, 25),
    });
  }

  return drafts;
});

export const payments = paymentDrafts
  .sort((a, b) => new Date(a.paidAt) - new Date(b.paidAt))
  .map((payment, index) => ({
    id: `PAY-${30001 + index}`,
    ...payment,
    reference: referenceFor(payment.method),
    notes: payment.status === 'failed' ? 'Declined by issuing bank' : '',
    createdAt: payment.paidAt,
    updatedAt: payment.paidAt,
  }))
  .reverse();

// ---------- Insurance claims ----------
const REJECTION_REASONS = [
  'Service not covered under current plan',
  'Missing pre-authorisation',
  'Policy inactive on date of service',
  'Duplicate claim submission',
];

export const insuranceClaims = invoices
  .filter((invoice) => invoice.insuranceProvider && invoice.insuranceProvider !== 'Self-pay')
  .filter((invoice) => invoice.paymentMethod === 'insurance' || rnd.bool(0.22))
  .map((invoice, index) => {
    const coverage = rnd.pick([0.7, 0.8, 0.9]);
    const claimedAmount = Math.round(invoice.total * coverage);
    const status =
      invoice.paymentMethod === 'insurance' && invoice.status === 'paid'
        ? 'approved'
        : rnd.weighted([
            ['submitted', 3],
            ['pending', 2.5],
            ['approved', 2],
            ['rejected', 1],
          ]);
    const submittedAt = dateAfter(invoice.issuedAt, 5);
    const patient = patientById.get(invoice.patientId);
    return {
      id: `CLM-${7001 + index}`,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      provider: invoice.insuranceProvider,
      policyNumber: patient?.insuranceNumber ?? '—',
      claimedAmount,
      approvedAmount: status === 'approved' ? Math.round(claimedAmount * rnd.float(0.85, 1)) : 0,
      status,
      rejectionReason: status === 'rejected' ? rnd.pick(REJECTION_REASONS) : null,
      submittedAt,
      updatedAt: status === 'submitted' ? submittedAt : dateAfter(submittedAt, 14),
    };
  })
  .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

// ---------- Refunds ----------
const REFUND_REASONS = [
  'Procedure cancelled',
  'Duplicate payment',
  'Insurance settled balance',
  'Billing correction',
  'Service not rendered',
];

const refundedInvoices = invoices.filter((invoice) => invoice.status === 'refunded');
const partialRefundInvoices = rnd.sample(
  invoices.filter((invoice) => invoice.status === 'paid' && invoice.total > 300),
  6,
);

export const refunds = [
  ...refundedInvoices.map((invoice) => ({ invoice, amount: invoice.total, status: 'completed' })),
  ...partialRefundInvoices.map((invoice) => ({
    invoice,
    amount: Math.round(invoice.total * rnd.float(0.05, 0.25)),
    status: rnd.weighted([
      ['completed', 3],
      ['pending', 2],
      ['cancelled', 0.6],
    ]),
  })),
]
  .map(({ invoice, amount, status }, index) => {
    const requestedAt = dateAfter(invoice.issuedAt, 25);
    return {
      id: `RF-${5001 + index}`,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      amount,
      method: invoice.paymentMethod ?? 'card',
      reason: rnd.pick(REFUND_REASONS),
      status,
      requestedAt,
      processedAt: status === 'pending' ? null : dateAfter(requestedAt, 6),
    };
  })
  .sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt));
