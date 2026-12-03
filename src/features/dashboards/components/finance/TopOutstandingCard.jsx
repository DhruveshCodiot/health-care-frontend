import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { FileCheck2 } from 'lucide-react';
import { Card, DataTable, StatusBadge } from '@/components/common';
import { ROUTES } from '@/constants/routes';
import { formatDaysOverdue, formatMoney, getInvoiceSearchLink } from '../../utils/finance';
import styles from './Finance.module.css';

const buildColumns = (canOpenInvoices) => [
  {
    key: 'patientName',
    header: 'Patient',
    primary: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span className={styles.cellPrimary}>{row.patientName}</span>
        <span className={styles.cellMuted}>
          {row.departmentName} · {row.payer}
        </span>
      </span>
    ),
  },
  {
    key: 'invoiceNumber',
    header: 'Invoice',
    render: (row) =>
      canOpenInvoices ? (
        <Link
          to={getInvoiceSearchLink(row.invoiceNumber)}
          className={styles.invoiceLink}
          aria-label={`Open invoice ${row.invoiceNumber} for ${row.patientName}`}
        >
          {row.invoiceNumber}
        </Link>
      ) : (
        <span className={styles.numeric}>{row.invoiceNumber}</span>
      ),
  },
  {
    key: 'balance',
    header: 'Balance',
    align: 'right',
    render: (row) => <span className={styles.numeric}>{formatMoney(row.balance)}</span>,
  },
  {
    key: 'daysOverdue',
    header: 'Days overdue',
    align: 'right',
    render: (row) => (
      <span className={clsx(styles.numeric, row.daysOverdue > 0 && styles.overdue)}>
        {formatDaysOverdue(row.daysOverdue)}
      </span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => <StatusBadge status={row.status} />,
  },
];

/** Largest open balances - each links to the invoice in the billing module. */
const TopOutstandingCard = ({ accounts = [], canOpenInvoices = true }) => {
  const columns = useMemo(() => buildColumns(canOpenInvoices), [canOpenInvoices]);

  return (
    <Card
      title="Top Outstanding Accounts"
      subtitle="Largest open balances across all payers"
      padding="none"
      actions={
        canOpenInvoices && (
          <Link to={ROUTES.BILLING_INVOICES} className={styles.cardLink}>
            All invoices
          </Link>
        )
      }
    >
      <DataTable
        className={styles.flatTable}
        columns={columns}
        data={accounts}
        caption="Top outstanding accounts"
        emptyState={{
          icon: FileCheck2,
          title: 'No outstanding balances',
          description: 'Every invoice has been settled.',
        }}
      />
    </Card>
  );
};

export default TopOutstandingCard;
