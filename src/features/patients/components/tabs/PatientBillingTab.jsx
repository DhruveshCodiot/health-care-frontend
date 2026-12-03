import { CircleDollarSign, Receipt, Wallet, WalletCards } from 'lucide-react';
import { DataTable, StatCard, StatusBadge } from '@/components/common';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';
import { usePatientBilling } from '../../patientHooks';
import styles from './PatientTabs.module.css';

const money = (value) => <span className={styles.amount}>{formatCurrency(value)}</span>;

const COLUMNS = [
  {
    key: 'invoiceNumber',
    header: 'Invoice',
    sortable: true,
    primary: true,
    render: (row) => <span className="mono">{row.invoiceNumber}</span>,
  },
  { key: 'issuedAt', header: 'Issued', sortable: true, render: (row) => formatDate(row.issuedAt) },
  {
    key: 'dueDate',
    header: 'Due',
    sortable: true,
    hideOnMobile: true,
    render: (row) => formatDate(row.dueDate),
  },
  {
    key: 'items',
    header: 'Services',
    hideOnMobile: true,
    render: (row) => row.items?.map((item) => item.description).join(', ') || '—',
  },
  {
    key: 'total',
    header: 'Total',
    sortable: true,
    align: 'right',
    render: (row) => money(row.total),
  },
  { key: 'paid', header: 'Paid', sortable: true, align: 'right', render: (row) => money(row.paid) },
  {
    key: 'balance',
    header: 'Balance',
    sortable: true,
    align: 'right',
    render: (row) => money(row.balance),
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusBadge status={row.status} />,
  },
];

/** Billing summary + invoice history for the patient. */
const PatientBillingTab = ({ patientId }) => {
  const { data, meta, loading, error, reload } = usePatientBilling(patientId);
  const summaryLoading = loading && !meta;

  return (
    <div className="stack">
      {!error && (
        <div className={styles.stats}>
          <StatCard
            title="Total billed"
            value={formatCurrency(meta?.totalBilled ?? 0)}
            description={`${meta?.total ?? 0} invoice(s)`}
            icon={Receipt}
            tone="primary"
            loading={summaryLoading}
          />
          <StatCard
            title="Total paid"
            value={formatCurrency(meta?.totalPaid ?? 0)}
            icon={Wallet}
            tone="success"
            loading={summaryLoading}
          />
          <StatCard
            title="Outstanding"
            value={formatCurrency(meta?.outstanding ?? 0)}
            icon={WalletCards}
            tone={meta?.outstanding > 0 ? 'danger' : 'success'}
            loading={summaryLoading}
          />
        </div>
      )}

      <DataTable
        title="Invoices"
        caption="Patient invoices"
        columns={COLUMNS}
        data={data ?? []}
        loading={loading}
        error={error}
        onRetry={reload}
        clientSide
        emptyState={{
          icon: CircleDollarSign,
          title: 'No billing records found',
          description: 'Invoices for this patient will appear here.',
        }}
      />
    </div>
  );
};

export default PatientBillingTab;
