import { useMemo } from 'react';
import { ArrowRight, ArrowRightLeft } from 'lucide-react';
import { DataTable, Select } from '@/components/common';
import { formatDateTime } from '@/utils/formatDate';
import { useTransferList } from '../admissionHooks';
import { toOptions } from '../admissionUtils';
import styles from './Admissions.module.css';

const Placement = ({ bed, department }) => (
  <div className={styles.cell}>
    <span className={styles.primary}>{bed}</span>
    <span className={styles.secondary}>{department}</span>
  </div>
);

const COLUMNS = [
  {
    key: 'id',
    header: 'Transfer',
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
        <span className={styles.secondary}>{row.admissionId}</span>
      </div>
    ),
  },
  {
    key: 'fromBedNumber',
    header: 'From',
    render: (row) => <Placement bed={row.fromBedNumber} department={row.fromDepartmentName} />,
  },
  {
    key: 'direction',
    header: <span className="sr-only">Direction</span>,
    hideOnMobile: true,
    width: 32,
    render: () => <ArrowRight size={16} aria-hidden="true" />,
  },
  {
    key: 'toBedNumber',
    header: 'To',
    render: (row) => <Placement bed={row.toBedNumber} department={row.toDepartmentName} />,
  },
  { key: 'reason', header: 'Reason' },
  {
    key: 'transferredAt',
    header: 'Transferred',
    sortable: true,
    render: (row) => formatDateTime(row.transferredAt),
  },
];

/** Ward-to-ward transfer log. */
const TransferTable = ({ departments, version }) => {
  const { transfers, meta, loading, error, refresh, query } = useTransferList({ version });
  const departmentOptions = useMemo(() => toOptions(departments), [departments]);

  return (
    <DataTable
      caption="Ward transfers"
      columns={COLUMNS}
      data={transfers}
      loading={loading}
      error={error}
      onRetry={refresh}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search patient, bed, reason…',
      }}
      toolbar={
        <Select
          label="Destination department"
          hideLabel
          placeholder="All destinations"
          options={departmentOptions}
          value={query.filters.toDepartmentId}
          onChange={(event) => query.setFilter('toDepartmentId', event.target.value)}
          containerClassName={styles.filter}
        />
      }
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta ?? undefined}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      emptyState={{
        icon: ArrowRightLeft,
        title: 'No transfers found',
        description: query.hasActiveFilters
          ? 'Try adjusting your search or filters.'
          : 'Transfers between wards will be logged here.',
      }}
    />
  );
};

export default TransferTable;
