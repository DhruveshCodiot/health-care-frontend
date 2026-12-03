import { ArrowDown, ArrowUp, CircleCheck, TriangleAlert } from 'lucide-react';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';
import { capitalize } from '@/utils/helpers';

/** Lab flag presentation: an icon and a text label always accompany the colour. */
export const RESULT_FLAG_META = Object.freeze({
  normal: { label: 'Normal', variant: 'success', icon: CircleCheck },
  high: { label: 'High', variant: 'warning', icon: ArrowUp },
  low: { label: 'Low', variant: 'info', icon: ArrowDown },
  critical: { label: 'Critical', variant: 'danger', icon: TriangleAlert },
});

export const getResultFlagMeta = (flag) => RESULT_FLAG_META[flag] ?? RESULT_FLAG_META.normal;

/** "3.5 – 5.1 mmol/L" (or "< 34 ng/L" when the range starts at zero). */
export const formatReferenceRange = ({ low, high, unit }) => {
  const suffix = unit ? ` ${unit}` : '';
  if (low === null || low === undefined) return `< ${high}${suffix}`;
  if (Number(low) === 0) return `< ${high}${suffix}`;
  return `${low} – ${high}${suffix}`;
};

export const formatResultValue = ({ value, unit }) => (unit ? `${value} ${unit}` : String(value));

/** "Female · 50 yrs · PT-1197" */
export const buildPatientMeta = (patient) =>
  patient
    ? [capitalize(patient.gender), patient.age !== null && `${patient.age} yrs`, patient.id]
        .filter(Boolean)
        .join(' · ')
    : '';

export const VITALS_SERIES = [
  { key: 'systolic', label: 'Systolic (mmHg)' },
  { key: 'diastolic', label: 'Diastolic (mmHg)' },
];

export const formatMonth = (iso) => formatDate(iso, 'monthYear');

/** Latest vitals as label/value tiles. */
export const buildVitalsTiles = (vitals) =>
  vitals
    ? [
        { key: 'bp', label: 'Blood pressure', value: `${vitals.bloodPressure} mmHg` },
        { key: 'hr', label: 'Heart rate', value: `${vitals.heartRate} bpm` },
        { key: 'spo2', label: 'SpO₂', value: `${vitals.oxygenSaturation}%` },
        { key: 'weight', label: 'Weight', value: `${vitals.weight} kg` },
      ]
    : [];

/** Refill presentation: none left needs attention, one left is a warning. */
export const getRefillMeta = (refillsLeft) => {
  if (refillsLeft <= 0) return { label: 'No refills left', variant: 'danger' };
  if (refillsLeft === 1) return { label: '1 refill left', variant: 'warning' };
  return { label: `${refillsLeft} refills left`, variant: 'neutral' };
};

/** Billing card rows derived from the billing payload. */
export const buildBillingRows = (billing) => {
  if (!billing) return [];
  return [
    {
      key: 'open',
      label: 'Open statements',
      value: billing.overdueInvoices
        ? `${billing.openInvoices} (${billing.overdueInvoices} overdue)`
        : String(billing.openInvoices),
    },
    {
      key: 'due',
      label: 'Next due date',
      value: billing.nextDueDate ? formatDate(billing.nextDueDate) : '—',
    },
    {
      key: 'last',
      label: 'Last payment',
      value: billing.lastPayment
        ? `${formatCurrency(billing.lastPayment.amount)} on ${formatDate(billing.lastPayment.paidAt)}`
        : 'No payments yet',
    },
    { key: 'insurance', label: 'Insurance', value: billing.insuranceProvider ?? '—' },
  ];
};

export const PREVIEW_ACTION_MESSAGE =
  'Staff preview - the patient completes this from their own portal.';
