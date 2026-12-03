import { CalendarX2, Eye, Pencil, XCircle } from 'lucide-react';
import { DataTable, StatusBadge } from '@/components/common';
import { formatDate } from '@/utils/formatDate';
import PatientIdentity from '@/features/patients/components/PatientIdentity';
import { formatTimeRange, isActiveAppointment } from '../appointmentUtils';
import styles from './AppointmentsTable.module.css';

const COLUMNS = [
  {
    key: 'id',
    header: 'ID',
    sortable: true,
    width: 100,
    hideOnMobile: true,
    render: (row) => <span className="mono">{row.id}</span>,
  },
  {
    key: 'patientName',
    header: 'Patient',
    sortable: true,
    primary: true,
    render: (row) => <PatientIdentity name={row.patientName} secondary={row.patientPhone} />,
  },
  {
    key: 'date',
    header: 'Date & Time',
    sortable: true,
    render: (row) => (
      <div className={styles.cellStack}>
        <span>{formatDate(row.date)}</span>
        <span className={styles.muted}>{formatTimeRange(row)}</span>
      </div>
    ),
  },
  {
    key: 'doctorName',
    header: 'Doctor',
    sortable: true,
    render: (row) => (
      <div className={styles.cellStack}>
        <span>{row.doctorName}</span>
        <span className={styles.muted}>{row.departmentName}</span>
      </div>
    ),
  },
  { key: 'type', header: 'Type', sortable: true, hideOnMobile: true },
  { key: 'room', header: 'Room', hideOnMobile: true, render: (row) => row.room || '—' },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusBadge status={row.status} />,
  },
];

/** Server-driven appointments table with View / Edit / Cancel row actions. */
const AppointmentsTable = ({
  appointments,
  meta,
  loading,
  error,
  onRetry,
  query,
  canEdit,
  onView,
  onEdit,
  onCancel,
  emptyState,
}) => {
  const rowActions = (row) => {
    const editable = canEdit && isActiveAppointment(row);
    return [
      { key: 'view', label: 'View', icon: Eye, onClick: () => onView(row) },
      { key: 'edit', label: 'Edit', icon: Pencil, onClick: () => onEdit(row), hidden: !editable },
      {
        key: 'cancel',
        label: 'Cancel appointment',
        icon: XCircle,
        danger: true,
        onClick: () => onCancel(row),
        hidden: !editable,
      },
    ];
  };

  return (
    <DataTable
      caption="Appointments"
      columns={COLUMNS}
      data={appointments}
      loading={loading}
      error={error}
      onRetry={onRetry}
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      rowActions={rowActions}
      onRowClick={onView}
      emptyState={{ icon: CalendarX2, ...emptyState }}
    />
  );
};

export default AppointmentsTable;
