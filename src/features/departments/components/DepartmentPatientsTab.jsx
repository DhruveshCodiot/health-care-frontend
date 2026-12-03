import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { Users } from 'lucide-react';
import { Avatar, DataTable, Select, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { PATIENT_STATUS, toStatusOptions } from '@/constants/status';
import { formatDate } from '@/utils/formatDate';
import { capitalize } from '@/utils/helpers';
import { useDepartmentPatients } from '../departmentHooks';
import styles from './DepartmentTabs.module.css';

const STATUS_OPTIONS = toStatusOptions(PATIENT_STATUS);

/** Patients tab: server-paginated, searchable patients of the department. */
const DepartmentPatientsTab = ({ department }) => {
  const { patients, meta, loading, error, reload, query } = useDepartmentPatients(department.id);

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
            <div className={styles.stacked}>
              <Link
                to={buildPath(ROUTES.PATIENT_DETAILS, { id: patient.id })}
                className={styles.link}
              >
                {patient.name}
              </Link>
              <span className={styles.meta}>
                <span className="mono">{patient.id}</span> · {patient.age} yrs ·{' '}
                {capitalize(patient.gender)}
              </span>
            </div>
          </div>
        ),
      },
      {
        key: 'doctorName',
        header: 'Attending doctor',
        sortable: true,
        render: (patient) => (
          <Link
            to={buildPath(ROUTES.DOCTOR_DETAILS, { id: patient.doctorId })}
            className={styles.link}
          >
            {patient.doctorName}
          </Link>
        ),
      },
      { key: 'bloodGroup', header: 'Blood', hideOnMobile: true },
      { key: 'phone', header: 'Phone', hideOnMobile: true },
      {
        key: 'lastVisit',
        header: 'Last visit',
        sortable: true,
        render: (patient) => formatDate(patient.admittedAt ?? patient.lastVisit),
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
      caption={`${department.name} patients`}
      columns={columns}
      data={patients}
      loading={loading}
      error={error}
      onRetry={reload}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search name, ID, phone or doctor…',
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
          : `Patients treated in ${department.name} will appear here.`,
      }}
    />
  );
};

export default DepartmentPatientsTab;
