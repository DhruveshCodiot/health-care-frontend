import { ClipboardCheck, ClipboardList, Eye } from 'lucide-react';
import { DataTable, Select } from '@/components/common';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDateTime } from '@/utils/formatDate';
import { PRESCRIPTION_STATUS, PRESCRIPTION_STATUS_OPTIONS } from '../pharmacyConstants';
import { usePrescriptionList } from '../pharmacyHooks';
import { prescriptionItemsSummary } from '../pharmacyUtils';
import PrescriptionStatusBadge from './PrescriptionStatusBadge';
import styles from './Pharmacy.module.css';

const COLUMNS = [
  {
    key: 'id',
    header: 'Prescription',
    sortable: true,
    hideOnMobile: true,
    render: (row) => <span className="mono">{row.id}</span>,
  },
  {
    key: 'patientName',
    header: 'Patient',
    sortable: true,
    primary: true,
    render: (row) => (
      <div className={styles.cell}>
        <span className={styles.primary}>{row.patientName}</span>
        <span className={styles.secondary}>{row.patientId}</span>
      </div>
    ),
  },
  {
    key: 'doctorName',
    header: 'Prescribed by',
    sortable: true,
    render: (row) => (
      <div className={styles.cell}>
        <span>{row.doctorName}</span>
        <span className={styles.secondary}>{row.departmentName}</span>
      </div>
    ),
  },
  {
    key: 'itemsCount',
    header: 'Items',
    sortable: true,
    render: (row) => (
      <span title={prescriptionItemsSummary(row.items)}>
        {row.itemsCount} {row.itemsCount === 1 ? 'item' : 'items'}
      </span>
    ),
  },
  {
    key: 'prescribedAt',
    header: 'Date',
    sortable: true,
    render: (row) => formatDateTime(row.prescribedAt),
  },
  {
    key: 'totalAmount',
    header: 'Amount',
    sortable: true,
    align: 'right',
    hideOnMobile: true,
    render: (row) => formatCurrency(row.totalAmount),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => <PrescriptionStatusBadge status={row.status} />,
  },
];

/**
 * Prescription queue with dispense action.
 * @param {{ version: number, canWrite: boolean, dispensingId: string|null, onView: Function, onDispense: Function }} props
 */
const PrescriptionTable = ({ version, canWrite, dispensingId, onView, onDispense }) => {
  const { prescriptions, meta, loading, error, refresh, query } = usePrescriptionList({ version });

  const rowActions = (row) => [
    { key: 'view', label: 'View prescription', icon: Eye, onClick: () => onView(row) },
    {
      key: 'dispense',
      label: 'Dispense',
      icon: ClipboardCheck,
      onClick: () => onDispense(row),
      hidden: !canWrite || row.status !== PRESCRIPTION_STATUS.PENDING || dispensingId === row.id,
    },
  ];

  return (
    <DataTable
      caption="Prescriptions"
      columns={COLUMNS}
      data={prescriptions}
      loading={loading}
      error={error}
      onRetry={refresh}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search patient, doctor, Rx number…',
      }}
      toolbar={
        <Select
          label="Prescription status"
          hideLabel
          placeholder="All statuses"
          options={PRESCRIPTION_STATUS_OPTIONS}
          value={query.filters.status}
          onChange={(event) => query.setFilter('status', event.target.value)}
          containerClassName={styles.filter}
        />
      }
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta ?? undefined}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      rowActions={rowActions}
      onRowClick={onView}
      emptyState={{
        icon: ClipboardList,
        title: 'No prescriptions found',
        description: query.hasActiveFilters
          ? 'Try adjusting your search or filters.'
          : 'Prescriptions written by doctors will appear here for dispensing.',
      }}
    />
  );
};

export default PrescriptionTable;
