import { useMemo } from 'react';
import { ArrowRightLeft, BedDouble, Eye, LogOut, Plus } from 'lucide-react';
import { Avatar, Button, DataTable, Select, StatusBadge } from '@/components/common';
import { ADMISSION_STATUS } from '@/constants/status';
import { formatDate, formatDateTime } from '@/utils/formatDate';
import {
  ADMISSION_STATUS_OPTIONS,
  ADMISSION_TYPE_OPTIONS,
  DISCHARGE_CONDITION_LABELS,
} from '../admissionConstants';
import { useAdmissionList } from '../admissionHooks';
import { formatLengthOfStay, patientDemographics, toOptions } from '../admissionUtils';
import AdmissionTypeBadge from './AdmissionTypeBadge';
import styles from './Admissions.module.css';

const Cell = ({ primary, secondary }) => (
  <div className={styles.cell}>
    <span className={styles.primary}>{primary}</span>
    {secondary && <span className={styles.secondary}>{secondary}</span>}
  </div>
);

const patientColumn = {
  key: 'patientName',
  header: 'Patient',
  sortable: true,
  primary: true,
  render: (row) => (
    <div className={styles.patient}>
      <Avatar name={row.patientName} size="sm" />
      <Cell
        primary={row.patientName}
        secondary={[row.patientId, patientDemographics(row)].filter(Boolean).join(' · ')}
      />
    </div>
  ),
};

const bedColumn = {
  key: 'bedNumber',
  header: 'Ward / Bed',
  sortable: true,
  render: (row) => <Cell primary={row.bedNumber} secondary={row.departmentName} />,
};

const doctorColumn = { key: 'doctorName', header: 'Attending', sortable: true, hideOnMobile: true };

const stayColumn = {
  key: 'lengthOfStay',
  header: 'Stay',
  sortable: true,
  align: 'right',
  render: (row) => formatLengthOfStay(row.lengthOfStay),
};

const ADMISSION_COLUMNS = [
  {
    key: 'id',
    header: 'Admission',
    sortable: true,
    hideOnMobile: true,
    render: (row) => <span className="mono">{row.id}</span>,
  },
  patientColumn,
  bedColumn,
  doctorColumn,
  {
    key: 'admissionType',
    header: 'Type',
    sortable: true,
    render: (row) => <AdmissionTypeBadge type={row.admissionType} />,
  },
  {
    key: 'admittedAt',
    header: 'Admitted',
    sortable: true,
    render: (row) => formatDateTime(row.admittedAt),
  },
  stayColumn,
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
];

const DISCHARGE_COLUMNS = [
  patientColumn,
  bedColumn,
  doctorColumn,
  {
    key: 'admittedAt',
    header: 'Admitted',
    sortable: true,
    hideOnMobile: true,
    render: (row) => formatDate(row.admittedAt),
  },
  {
    key: 'dischargedAt',
    header: 'Discharged',
    sortable: true,
    render: (row) => formatDateTime(row.dischargedAt),
  },
  stayColumn,
  {
    key: 'dischargeCondition',
    header: 'Condition',
    render: (row) => DISCHARGE_CONDITION_LABELS[row.dischargeCondition] ?? '—',
  },
  {
    key: 'followUpDate',
    header: 'Follow-up',
    sortable: true,
    render: (row) => formatDate(row.followUpDate),
  },
];

/**
 * Admissions or discharges list (server-side search, filters, sort and pagination).
 * @param {{ mode: 'admissions'|'discharges', departments: Array, canWrite: boolean, version: number,
 *   onView: Function, onDischarge?: Function, onTransfer?: Function, onCreate?: Function }} props
 */
const AdmissionTable = ({
  mode,
  departments,
  canWrite,
  version,
  onView,
  onDischarge,
  onTransfer,
  onCreate,
}) => {
  const isDischarges = mode === 'discharges';
  const { admissions, meta, loading, error, refresh, query } = useAdmissionList({
    status: isDischarges ? ADMISSION_STATUS.DISCHARGED : ADMISSION_STATUS.ADMITTED,
    version,
  });
  const departmentOptions = useMemo(() => toOptions(departments), [departments]);

  const rowActions = (row) => [
    { key: 'view', label: 'View details', icon: Eye, onClick: () => onView(row) },
    {
      key: 'transfer',
      label: 'Transfer',
      icon: ArrowRightLeft,
      onClick: () => onTransfer?.(row),
      hidden: !canWrite || row.status !== ADMISSION_STATUS.ADMITTED || !onTransfer,
    },
    {
      key: 'discharge',
      label: 'Discharge',
      icon: LogOut,
      onClick: () => onDischarge?.(row),
      hidden: !canWrite || row.status !== ADMISSION_STATUS.ADMITTED || !onDischarge,
    },
  ];

  const toolbar = (
    <>
      <Select
        label="Department"
        hideLabel
        placeholder="All departments"
        options={departmentOptions}
        value={query.filters.departmentId}
        onChange={(event) => query.setFilter('departmentId', event.target.value)}
        containerClassName={styles.filter}
      />
      {!isDischarges && (
        <>
          <Select
            label="Admission type"
            hideLabel
            placeholder="All types"
            options={ADMISSION_TYPE_OPTIONS}
            value={query.filters.admissionType}
            onChange={(event) => query.setFilter('admissionType', event.target.value)}
            containerClassName={styles.filter}
          />
          <Select
            label="Status"
            hideLabel
            placeholder="All statuses"
            options={ADMISSION_STATUS_OPTIONS}
            value={query.filters.status}
            onChange={(event) => query.setFilter('status', event.target.value)}
            containerClassName={styles.filter}
          />
        </>
      )}
    </>
  );

  const emptyState = isDischarges
    ? {
        icon: LogOut,
        title: 'No discharges found',
        description: query.hasActiveFilters
          ? 'Try adjusting your search or filters.'
          : 'Discharged patients will appear here.',
      }
    : {
        icon: BedDouble,
        title: 'No admissions found',
        description: query.hasActiveFilters
          ? 'Try adjusting your search or filters.'
          : 'There are no inpatients right now.',
        action:
          canWrite && onCreate ? (
            <Button icon={Plus} onClick={onCreate}>
              New Admission
            </Button>
          ) : undefined,
      };

  return (
    <DataTable
      caption={isDischarges ? 'Discharged patients' : 'Admissions'}
      columns={isDischarges ? DISCHARGE_COLUMNS : ADMISSION_COLUMNS}
      data={admissions}
      loading={loading}
      error={error}
      onRetry={refresh}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search patient, bed, diagnosis…',
      }}
      toolbar={toolbar}
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta ?? undefined}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      rowActions={rowActions}
      onRowClick={onView}
      emptyState={emptyState}
    />
  );
};

export default AdmissionTable;
