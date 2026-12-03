import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { CalendarX2 } from 'lucide-react';
import { DataTable, Select, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { APPOINTMENT_STATUS, toStatusOptions } from '@/constants/status';
import { formatDate, formatTime } from '@/utils/formatDate';
import { useDoctorAppointments } from '../doctorHooks';
import styles from './DoctorTabs.module.css';

const STATUS_OPTIONS = toStatusOptions(APPOINTMENT_STATUS);

/** Appointments tab: server-paginated, searchable, filterable by status. */
const DoctorAppointmentsTab = ({ doctorId }) => {
  const { appointments, meta, loading, error, reload, query } = useDoctorAppointments(doctorId);

  const columns = useMemo(
    () => [
      {
        key: 'date',
        header: 'Date & time',
        sortable: true,
        primary: true,
        render: (appointment) => (
          <div className={styles.personText}>
            <Link
              to={buildPath(ROUTES.APPOINTMENT_DETAILS, { id: appointment.id })}
              className={styles.link}
            >
              {formatDate(appointment.date)}
            </Link>
            <span className={styles.personMeta}>
              {formatTime(appointment.date)} · {appointment.duration} min
            </span>
          </div>
        ),
      },
      {
        key: 'patientName',
        header: 'Patient',
        sortable: true,
        render: (appointment) => (
          <Link
            to={buildPath(ROUTES.PATIENT_DETAILS, { id: appointment.patientId })}
            className={styles.link}
          >
            {appointment.patientName}
          </Link>
        ),
      },
      { key: 'type', header: 'Type', sortable: true },
      { key: 'reason', header: 'Reason', hideOnMobile: true },
      {
        key: 'id',
        header: 'Reference',
        hideOnMobile: true,
        render: (appointment) => <span className="mono">{appointment.id}</span>,
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (appointment) => <StatusBadge status={appointment.status} />,
      },
    ],
    [],
  );

  return (
    <DataTable
      title="Appointments"
      caption="Doctor appointments"
      columns={columns}
      data={appointments}
      loading={loading}
      error={error}
      onRetry={reload}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search patient, reason or ID…',
      }}
      toolbar={
        <Select
          label="Appointment status"
          hideLabel
          value={query.filters.status}
          onChange={(event) => query.setFilter('status', event.target.value)}
          options={STATUS_OPTIONS}
          placeholder="All statuses"
          containerClassName={styles.toolbarSelect}
        />
      }
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      emptyState={{
        icon: CalendarX2,
        title: query.hasActiveFilters ? 'No matching appointments' : 'No appointments yet',
        description: query.hasActiveFilters
          ? 'Try adjusting your search or status filter.'
          : 'Appointments booked with this doctor will appear here.',
      }}
    />
  );
};

export default DoctorAppointmentsTab;
