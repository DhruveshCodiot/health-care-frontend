import { setIn } from 'formik';
import { INVOICE_STATUS } from '@/constants/status';
import { applyApiErrorsToForm } from '@/utils/error';
import { formatDate, toInputDate } from '@/utils/formatDate';
import { PAYMENT_METHOD_LABELS } from './billingConstants';

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const roundMoney = (value) => Math.round(value * 100) / 100;

export const lineTotal = (item) => roundMoney(toNumber(item?.quantity) * toNumber(item?.unitPrice));

/**
 * Invoice arithmetic shared by the create form preview and the details view.
 * Discount applies to the subtotal; tax applies to the discounted amount.
 *
 * @param {Array<{ quantity: number|string, unitPrice: number|string }>} items
 * @param {{ discountPercent?: number|string, taxRate?: number|string }} rates
 * @returns {{ subtotal: number, discount: number, tax: number, total: number }}
 */
export const calculateInvoiceTotals = (items = [], { discountPercent = 0, taxRate = 0 } = {}) => {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + lineTotal(item), 0));
  const discount = roundMoney(
    (subtotal * Math.min(Math.max(toNumber(discountPercent), 0), 100)) / 100,
  );
  const taxable = Math.max(0, subtotal - discount);
  const tax = roundMoney((taxable * Math.max(toNumber(taxRate), 0)) / 100);
  return { subtotal, discount, tax, total: roundMoney(taxable + tax) };
};

/** Payments can be recorded while money is owed on a live invoice. */
export const canAcceptPayment = (invoice) =>
  Boolean(invoice) &&
  invoice.balance > 0 &&
  ![INVOICE_STATUS.REFUNDED, INVOICE_STATUS.CANCELLED, INVOICE_STATUS.PAID].includes(
    invoice.status,
  );

export const getPaymentMethodLabel = (method) => PAYMENT_METHOD_LABELS[method] ?? '—';

/** Form values -> API payload for POST /billing/invoices. */
export const toInvoicePayload = (values) => ({
  patientId: values.patientId,
  departmentId: values.departmentId || undefined,
  issuedAt: values.issuedAt,
  dueDate: values.dueDate,
  items: values.items.map((item) => ({
    description: item.description.trim(),
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
  })),
  discountPercent: Number(values.discountPercent) || 0,
  taxRate: Number(values.taxRate) || 0,
  notes: values.notes?.trim() ?? '',
});

/** Form values -> API payload for POST /billing/invoices/:id/payments. */
export const toPaymentPayload = (values) => ({
  amount: Number(values.amount),
  method: values.method,
  reference: values.reference?.trim() ?? '',
  paidAt: values.paidAt,
  notes: values.notes?.trim() ?? '',
});

export const addDays = (date, days) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
};

export const todayInput = () => toInputDate(new Date());

/** Trend x-axis label for the overview chart granularity. */
export const formatTrendLabel = (value, granularity) =>
  formatDate(value, granularity === 'month' ? 'monthYear' : 'dayMonth');

export const INVOICE_CSV_COLUMNS = [
  { key: 'invoiceNumber', header: 'Invoice #' },
  { key: 'patientName', header: 'Patient' },
  { key: 'patientId', header: 'Patient ID' },
  { key: 'departmentName', header: 'Department' },
  { key: 'issuedAt', header: 'Issued', accessor: (row) => toInputDate(row.issuedAt) },
  { key: 'dueDate', header: 'Due', accessor: (row) => toInputDate(row.dueDate) },
  { key: 'total', header: 'Total' },
  { key: 'paid', header: 'Paid' },
  { key: 'balance', header: 'Balance' },
  { key: 'status', header: 'Status' },
];

export const PAYMENT_CSV_COLUMNS = [
  { key: 'id', header: 'Payment ID' },
  { key: 'invoiceNumber', header: 'Invoice #' },
  { key: 'patientName', header: 'Patient' },
  { key: 'amount', header: 'Amount' },
  { key: 'method', header: 'Method', accessor: (row) => getPaymentMethodLabel(row.method) },
  { key: 'reference', header: 'Reference' },
  { key: 'paidAt', header: 'Date', accessor: (row) => toInputDate(row.paidAt) },
  { key: 'status', header: 'Status' },
];

export const csvFileName = (prefix) => `${prefix}-${todayInput()}`;

/** `{ 'items.0.description': msg }` -> `{ items: [{ description: msg }] }` so Formik can show nested errors. */
export const toFormikErrors = (fieldErrors = {}) =>
  Object.entries(fieldErrors).reduce((errors, [path, message]) => setIn(errors, path, message), {});

/** `applyApiErrorsToForm` for forms with array fields (invoice line items). */
export const applyNestedApiErrors = (error, helpers) =>
  applyApiErrorsToForm(error, {
    ...helpers,
    setErrors: (fieldErrors) => helpers.setErrors(toFormikErrors(fieldErrors)),
  });
