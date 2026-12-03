import { Link } from '@/routes/workspaceNavigation';
import { StatusBadge } from '@/components/common';
import { buildPath, ROUTES } from '@/constants/routes';
import { INVOICE_STATUS } from '@/constants/status';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';
import styles from './Billing.module.css';

const stopPropagation = (event) => event.stopPropagation();

const money = (value) => <span className={styles.amount}>{formatCurrency(value)}</span>;

const columnDefs = {
  invoiceNumber: {
    key: 'invoiceNumber',
    header: 'Invoice #',
    sortable: true,
    primary: true,
    render: (row) => <span className={styles.mono}>{row.invoiceNumber}</span>,
  },
  patient: {
    key: 'patientName',
    header: 'Patient',
    sortable: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <Link
          to={buildPath(ROUTES.PATIENT_DETAILS, { id: row.patientId })}
          className={styles.link}
          onClick={stopPropagation}
        >
          {row.patientName}
        </Link>
        <span className={styles.cellSub}>{row.patientId}</span>
      </span>
    ),
  },
  department: { key: 'departmentName', header: 'Department', sortable: true, hideOnMobile: true },
  issuedAt: {
    key: 'issuedAt',
    header: 'Issued',
    sortable: true,
    hideOnMobile: true,
    render: (row) => formatDate(row.issuedAt),
  },
  dueDate: {
    key: 'dueDate',
    header: 'Due',
    sortable: true,
    render: (row) => (
      <span className={row.status === INVOICE_STATUS.OVERDUE ? styles.overdueDate : undefined}>
        {formatDate(row.dueDate)}
      </span>
    ),
  },
  total: {
    key: 'total',
    header: 'Total',
    sortable: true,
    align: 'right',
    render: (row) => money(row.total),
  },
  paid: {
    key: 'paid',
    header: 'Paid',
    sortable: true,
    align: 'right',
    hideOnMobile: true,
    render: (row) => money(row.paid),
  },
  balance: {
    key: 'balance',
    header: 'Balance',
    sortable: true,
    align: 'right',
    render: (row) =>
      row.balance > 0 ? (
        <span className={styles.amountDue}>{formatCurrency(row.balance)}</span>
      ) : (
        money(row.balance)
      ),
  },
  status: {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusBadge status={row.status} />,
  },
};

/** Full invoice register columns (Invoices page). */
export const INVOICE_COLUMNS = [
  columnDefs.invoiceNumber,
  columnDefs.patient,
  columnDefs.department,
  columnDefs.issuedAt,
  columnDefs.dueDate,
  columnDefs.total,
  columnDefs.paid,
  columnDefs.balance,
  columnDefs.status,
];

/** Receivables view (overview "Outstanding" tab). */
export const OUTSTANDING_COLUMNS = [
  columnDefs.invoiceNumber,
  columnDefs.patient,
  columnDefs.department,
  columnDefs.dueDate,
  columnDefs.total,
  columnDefs.balance,
  columnDefs.status,
];

/** Compact list for the overview "Recent invoices" card. */
export const RECENT_INVOICE_COLUMNS = [
  { ...columnDefs.invoiceNumber, sortable: false },
  { ...columnDefs.patient, sortable: false },
  { ...columnDefs.issuedAt, sortable: false },
  { ...columnDefs.total, sortable: false },
  { ...columnDefs.status, sortable: false },
];
