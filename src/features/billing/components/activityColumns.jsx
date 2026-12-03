import { StatusBadge } from '@/components/common';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate, formatDateTime } from '@/utils/formatDate';
import { getPaymentMethodLabel } from '../billingUtils';
import ClaimStatusBadge from './ClaimStatusBadge';
import styles from './Billing.module.css';

const money = (value) => <span className={styles.amount}>{formatCurrency(value)}</span>;
const mono = (value) => <span className={styles.mono}>{value}</span>;

export const PAYMENT_COLUMNS = [
  { key: 'id', header: 'Payment ID', primary: true, render: (row) => mono(row.id) },
  {
    key: 'invoiceNumber',
    header: 'Invoice #',
    sortable: true,
    render: (row) => mono(row.invoiceNumber),
  },
  {
    key: 'patientName',
    header: 'Patient',
    sortable: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span>{row.patientName}</span>
        <span className={styles.cellSub}>{row.patientId}</span>
      </span>
    ),
  },
  {
    key: 'amount',
    header: 'Amount',
    sortable: true,
    align: 'right',
    render: (row) => money(row.amount),
  },
  {
    key: 'method',
    header: 'Method',
    sortable: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span>{getPaymentMethodLabel(row.method)}</span>
        {row.reference && <span className={styles.cellSub}>{row.reference}</span>}
      </span>
    ),
  },
  {
    key: 'paidAt',
    header: 'Date',
    sortable: true,
    hideOnMobile: true,
    render: (row) => formatDateTime(row.paidAt),
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusBadge status={row.status} />,
  },
];

export const CLAIM_COLUMNS = [
  { key: 'id', header: 'Claim ID', primary: true, sortable: true, render: (row) => mono(row.id) },
  {
    key: 'patientName',
    header: 'Patient',
    sortable: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span>{row.patientName}</span>
        <span className={styles.cellSub}>{row.invoiceNumber}</span>
      </span>
    ),
  },
  {
    key: 'provider',
    header: 'Insurer',
    sortable: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span>{row.provider}</span>
        <span className={styles.cellSub}>{row.policyNumber}</span>
      </span>
    ),
  },
  {
    key: 'claimedAmount',
    header: 'Claimed',
    sortable: true,
    align: 'right',
    render: (row) => money(row.claimedAmount),
  },
  {
    key: 'approvedAmount',
    header: 'Approved',
    sortable: true,
    align: 'right',
    render: (row) => (row.approvedAmount ? money(row.approvedAmount) : '—'),
  },
  {
    key: 'submittedAt',
    header: 'Submitted',
    sortable: true,
    hideOnMobile: true,
    render: (row) => formatDate(row.submittedAt),
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => (
      <span className={styles.cellStack} title={row.rejectionReason ?? undefined}>
        <ClaimStatusBadge status={row.status} />
        {row.rejectionReason && <span className={styles.cellSub}>{row.rejectionReason}</span>}
      </span>
    ),
  },
];

export const REFUND_COLUMNS = [
  { key: 'id', header: 'Refund ID', primary: true, sortable: true, render: (row) => mono(row.id) },
  {
    key: 'patientName',
    header: 'Patient',
    sortable: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span>{row.patientName}</span>
        <span className={styles.cellSub}>{row.invoiceNumber}</span>
      </span>
    ),
  },
  {
    key: 'amount',
    header: 'Amount',
    sortable: true,
    align: 'right',
    render: (row) => money(row.amount),
  },
  { key: 'reason', header: 'Reason', hideOnMobile: true },
  {
    key: 'method',
    header: 'Method',
    hideOnMobile: true,
    render: (row) => getPaymentMethodLabel(row.method),
  },
  {
    key: 'requestedAt',
    header: 'Requested',
    sortable: true,
    render: (row) => formatDate(row.requestedAt),
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusBadge status={row.status} />,
  },
];
