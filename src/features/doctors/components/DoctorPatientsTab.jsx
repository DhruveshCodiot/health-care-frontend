import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { Users } from 'lucide-react';
import { Avatar, Badge, DataTable, Select, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { PATIENT_STATUS, toStatusOptions } from '@/constants/status';
import { formatDate } from '@/utils/formatDate';
import { capitalize } from '@/utils/helpers';
import { useDoctorPatients } from '../doctorHooks';
import styles from './DoctorTabs.module.css';

const STATUS_OPTIONS = toStatusOptions(PATIENT_STATUS);

/** Patients tab: patients assigned to or seen by the doctor. */
const DoctorPatientsTab = ({ doctorId }) => {
  const { patients, meta, loading, error, reload, query } = useDoctorPatients(doctorId);

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'Patient',
        sortable: true,
        primary: true,
        render: (patient) => (
          <div className={styles.person}>
            <Avatar name={patient.name} size="sm" />
            <div className={styles.personText}>
              <Link
                to={buildPath(ROUTES.PATIENT_DETAILS, { id: patient.id })}
                className={styles.link}
              >
                {patient.name}
              </Link>
              <span className={styles.personMeta}>
                <span className="mono">{patient.id}</span> · {patient.age} yrs ·{' '}
                {capitalize(patient.gender)}
              </span>
            </div>
          </div>
        ),
      },
      { key: 'phone', header: 'Phone', hideOnMobile: true },
      {
        key: 'isPrimary',
        header: 'Relationship',
        render: (patient) =>
          patient.isPrimary ? (
            <Badge variant="primary" size="sm">
              Primary physician
            </Badge>
          ) : (
            <Badge variant="neutral" size="sm">
              Consulted
            </Badge>
          ),
      },
      {
        key: 'lastVisitWithDoctor',
        header: 'Last visit',
        sortable: true,
        render: (patient) => formatDate(patient.lastVisitWithDoctor ?? patient.lastVisit),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (patient) => <StatusBadge status={patient.status} />,
      },
    ],
    [],
  );

  return (
    <DataTable
      title="Patients"
      caption="Doctor patients"
      columns={columns}
      data={patients}
      loading={loading}
      error={error}
      onRetry={reload}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search name, ID or phone…',
      }}
      toolbar={
        <Select
          label="Patient status"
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
        icon: Users,
        title: query.hasActiveFilters ? 'No matching patients' : 'No patients yet',
        description: query.hasActiveFilters
          ? 'Try adjusting your search or status filter.'
          : 'Patients assigned to or seen by this doctor will appear here.',
      }}
    />
  );
};

export default DoctorPatientsTab;
