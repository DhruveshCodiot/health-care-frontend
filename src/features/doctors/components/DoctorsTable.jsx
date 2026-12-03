import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { Pencil, Stethoscope, Trash2 } from 'lucide-react';
import { Avatar, DataTable, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatCurrency, formatNumber } from '@/utils/formatCurrency';
import { formatExperience } from '../doctorHelpers';
import DoctorRating from './DoctorRating';
import styles from './DoctorsTable.module.css';

/**
 * Table view of the doctors directory (server-side sort + pagination).
 * Search and filters live in <DoctorFilters> above, shared with the grid view.
 */
const DoctorsTable = ({
  doctors,
  loading,
  error,
  onRetry,
  sort,
  onSort,
  pagination,
  onPageChange,
  onEdit,
  onDelete,
  emptyAction,
}) => {
  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'Doctor',
        sortable: true,
        primary: true,
        render: (doctor) => (
          <div className={styles.person}>
            <Avatar name={doctor.name} src={doctor.avatar} size="sm" />
            <div className={styles.personText}>
              <Link
                to={buildPath(ROUTES.DOCTOR_DETAILS, { id: doctor.id })}
                className={styles.personName}
              >
                {doctor.name}
              </Link>
              <span className={styles.personMeta}>
                <span className="mono">{doctor.id}</span> · {doctor.email}
              </span>
            </div>
          </div>
        ),
      },
      { key: 'specialization', header: 'Specialization', sortable: true },
      { key: 'departmentName', header: 'Department', sortable: true },
      {
        key: 'experience',
        header: 'Experience',
        sortable: true,
        hideOnMobile: true,
        render: (doctor) => formatExperience(doctor.experience),
      },
      {
        key: 'appointmentsToday',
        header: 'Appointments',
        sortable: true,
        align: 'right',
        render: (doctor) => (
          <span className={styles.appointments}>
            <strong>{formatNumber(doctor.appointmentsToday ?? 0)}</strong>
            <span className="text-muted">
              {' '}
              today · {formatNumber(doctor.appointmentsTotal ?? 0)} total
            </span>
          </span>
        ),
      },
      {
        key: 'consultationFee',
        header: 'Fee',
        sortable: true,
        align: 'right',
        hideOnMobile: true,
        render: (doctor) => formatCurrency(doctor.consultationFee),
      },
      {
        key: 'rating',
        header: 'Rating',
        sortable: true,
        render: (doctor) => <DoctorRating rating={doctor.rating} />,
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (doctor) => <StatusBadge status={doctor.status} />,
      },
    ],
    [],
  );

  const rowActions =
    onEdit || onDelete
      ? (doctor) => [
          {
            key: 'edit',
            label: `Edit ${doctor.name}`,
            icon: Pencil,
            onClick: () => onEdit?.(doctor),
            hidden: !onEdit,
          },
          {
            key: 'delete',
            label: `Delete ${doctor.name}`,
            icon: Trash2,
            danger: true,
            onClick: () => onDelete?.(doctor),
            hidden: !onDelete,
          },
        ]
      : undefined;

  return (
    <DataTable
      columns={columns}
      data={doctors}
      loading={loading}
      error={error}
      onRetry={onRetry}
      caption="Doctors"
      sort={sort}
      onSort={onSort}
      pagination={pagination}
      onPageChange={onPageChange}
      rowActions={rowActions}
      skeletonRows={8}
      emptyState={{
        icon: Stethoscope,
        title: 'No doctors found',
        description: 'Try adjusting your search or filters.',
        action: emptyAction,
      }}
    />
  );
};

export default DoctorsTable;
