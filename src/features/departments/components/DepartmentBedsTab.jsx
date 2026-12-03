import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { BedDouble } from 'lucide-react';
import { DonutChart } from '@/components/charts';
import {
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  ProgressBar,
  Select,
  Skeleton,
  StatusBadge,
} from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { BED_STATUS, toStatusOptions } from '@/constants/status';
import { formatCurrency, formatNumber } from '@/utils/formatCurrency';
import { formatRelativeTime } from '@/utils/formatDate';
import { useDepartmentBeds } from '../departmentHooks';
import styles from './DepartmentTabs.module.css';

const STATUS_OPTIONS = toStatusOptions(BED_STATUS);

/** Beds tab: occupancy breakdown by status + filterable bed list. */
const DepartmentBedsTab = ({ department }) => {
  const { beds, total, occupied, breakdown, status, setStatus, initialLoading, error, reload } =
    useDepartmentBeds(department.id);

  const columns = useMemo(
    () => [
      {
        key: 'number',
        header: 'Bed',
        sortable: true,
        primary: true,
        render: (bed) => (
          <div className={styles.stacked}>
            <strong>{bed.number}</strong>
            <span className={styles.meta}>Room {bed.room}</span>
          </div>
        ),
      },
      { key: 'ward', header: 'Ward', sortable: true, hideOnMobile: true },
      { key: 'type', header: 'Type', sortable: true },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (bed) => <StatusBadge status={bed.status} />,
      },
      {
        key: 'patientName',
        header: 'Patient',
        sortable: true,
        render: (bed) =>
          bed.patientId ? (
            <div className={styles.stacked}>
              <Link
                to={buildPath(ROUTES.PATIENT_DETAILS, { id: bed.patientId })}
                className={styles.link}
              >
                {bed.patientName}
              </Link>
              <span className={styles.meta}>since {formatRelativeTime(bed.occupiedSince)}</span>
            </div>
          ) : (
            <span className="text-muted">—</span>
          ),
      },
      {
        key: 'dailyRate',
        header: 'Daily rate',
        sortable: true,
        align: 'right',
        hideOnMobile: true,
        render: (bed) => formatCurrency(bed.dailyRate),
      },
    ],
    [],
  );

  if (!initialLoading && !error && total === 0) {
    return (
      <EmptyState
        icon={BedDouble}
        title="No inpatient beds"
        description={`${department.name} is an outpatient and diagnostic service without ward beds.`}
      />
    );
  }

  if (error && total === 0) {
    return <ErrorState title="Unable to load beds" message={error.message} onRetry={reload} />;
  }

  return (
    <div className={styles.bedsLayout}>
      <Card
        title="Occupancy by status"
        subtitle={`${formatNumber(total)} beds in ${department.name}`}
      >
        {initialLoading ? (
          <div className={styles.donutSkeleton}>
            <Skeleton circle height={180} />
            <Skeleton count={4} />
          </div>
        ) : (
          <div className="stack">
            <DonutChart
              data={breakdown}
              centerValue={formatNumber(total)}
              centerLabel="beds"
              size={180}
              valueFormatter={formatNumber}
              ariaLabel={`${department.name} beds by status`}
            />
            <ProgressBar value={occupied} max={total} variant="auto" label="Occupancy" showValue />
          </div>
        )}
      </Card>

      <DataTable
        key={status}
        clientSide
        title="Bed list"
        caption={`${department.name} beds`}
        columns={columns}
        data={beds}
        loading={initialLoading}
        error={error}
        onRetry={reload}
        toolbar={
          <Select
            label="Bed status"
            hideLabel
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={STATUS_OPTIONS}
            placeholder="All statuses"
            containerClassName={styles.toolbarSelect}
          />
        }
        emptyState={{
          icon: BedDouble,
          title: 'No beds match this filter',
          description: 'Choose another status to see more beds.',
        }}
      />
    </div>
  );
};

export default DepartmentBedsTab;
