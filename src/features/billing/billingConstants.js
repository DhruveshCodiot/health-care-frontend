import { APP_CONFIG } from '@/config/app.config';
import { INVOICE_STATUS, PAYMENT_STATUS, STATUS_META } from '@/constants/status';

export const PAYMENT_METHOD = Object.freeze({
  CARD: 'card',
  CASH: 'cash',
  INSURANCE: 'insurance',
  BANK_TRANSFER: 'bank_transfer',
});

export const PAYMENT_METHOD_LABELS = Object.freeze({
  [PAYMENT_METHOD.CARD]: 'Card',
  [PAYMENT_METHOD.CASH]: 'Cash',
  [PAYMENT_METHOD.INSURANCE]: 'Insurance',
  [PAYMENT_METHOD.BANK_TRANSFER]: 'Bank Transfer',
});

export const PAYMENT_METHOD_OPTIONS = Object.freeze(
  Object.values(PAYMENT_METHOD).map((value) => ({ value, label: PAYMENT_METHOD_LABELS[value] })),
);

/** Insurance claim lifecycle. */
export const CLAIM_STATUS = Object.freeze({
  SUBMITTED: 'submitted',
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

/** Badge presentation for statuses not covered by the shared STATUS_META map. */
export const CLAIM_STATUS_META = Object.freeze({
  [CLAIM_STATUS.SUBMITTED]: { label: 'Submitted', variant: 'info' },
  [CLAIM_STATUS.PENDING]: STATUS_META.pending,
  [CLAIM_STATUS.APPROVED]: { label: 'Approved', variant: 'success' },
  [CLAIM_STATUS.REJECTED]: { label: 'Rejected', variant: 'danger' },
});

export const REFUND_STATUS = Object.freeze({
  PENDING: 'pending',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

/** Invoices that still expect money. */
export const OPEN_INVOICE_STATUSES = Object.freeze([
  INVOICE_STATUS.PENDING,
  INVOICE_STATUS.PARTIAL,
  INVOICE_STATUS.OVERDUE,
]);

export const PAYABLE_PAYMENT_STATUS = PAYMENT_STATUS.SUCCESS;

const BILLING_RANGE_KEYS = ['30d', '90d', '1y'];
export const BILLING_RANGES = Object.freeze(
  APP_CONFIG.dashboardRanges.filter((range) => BILLING_RANGE_KEYS.includes(range.value)),
);
export const DEFAULT_BILLING_RANGE = '30d';

export const INVOICE_DEFAULTS = Object.freeze({
  taxRate: 5,
  discountPercent: 0,
  dueInDays: 30,
});

export const BILLING_MESSAGES = Object.freeze({
  PAYMENT_RECORDED: 'Payment recorded successfully',
  DELETE_FAILED: 'Unable to delete invoice',
  EXPORTED: (count) => `${count} record${count === 1 ? '' : 's'} exported`,
});

/** `/billing/invoices?action=create` opens the create-invoice modal (used by overview CTAs). */
export const INVOICE_ACTION_PARAM = 'action';
export const INVOICE_CREATE_ACTION = 'create';

/** Common chargeable services offered as suggestions in the line-item description field. */
export const SERVICE_SUGGESTIONS = Object.freeze([
  'Consultation fee',
  'Room charges (per day)',
  'Laboratory tests',
  'Radiology - CT scan',
  'Radiology - X-ray',
  'Medication',
  'Surgical procedure',
  'Physiotherapy session',
  'Emergency care',
  'ICU charges (per day)',
]);
