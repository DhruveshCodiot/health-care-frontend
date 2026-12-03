import { Ban, ClipboardPen, Eye, FlaskConical, Play, Plus, TestTubes } from 'lucide-react';
import { Button, DataTable, Select, StatusBadge } from '@/components/common';
import { LAB_STATUS } from '@/constants/status';
import { formatDateTime } from '@/utils/formatDate';
import {
  LAB_PRIORITY_OPTIONS,
  LAB_STATUS_OPTIONS,
  OPEN_STATUSES,
  RESULTED_STATUSES,
  RESULTED_STATUS_OPTIONS,
} from '../laboratoryConstants';
import { useLabOrders } from '../laboratoryHooks';
import { summarizeResults } from '../laboratoryUtils';
import { PriorityBadge, ResultFlagBadge } from './LabBadges';
import styles from './Laboratory.module.css';

const idColumn = {
  key: 'id',
  header: 'Order',
  sortable: true,
  hideOnMobile: true,
  render: (row) => <span className="mono">{row.id}</span>,
};

const patientColumn = {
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
};

const testColumn = {
  key: 'testName',
  header: 'Test',
  sortable: true,
  render: (row) => (
    <div className={styles.cell}>
      <span>{row.testName}</span>
      <span className={styles.secondary}>
        {row.testCode} · {row.category}
      </span>
    </div>
  ),
};

const statusColumn = {
  key: 'status',
  header: 'Status',
  sortable: true,
  render: (row) => <StatusBadge status={row.status} />,
};

const ORDER_COLUMNS = [
  idColumn,
  patientColumn,
  testColumn,
  { key: 'doctorName', header: 'Requested by', sortable: true, hideOnMobile: true },
  {
    key: 'priority',
    header: 'Priority',
    sortable: true,
    render: (row) => <PriorityBadge priority={row.priority} />,
  },
  {
    key: 'orderedAt',
    header: 'Ordered',
    sortable: true,
    render: (row) => formatDateTime(row.orderedAt),
  },
  statusColumn,
];

const RESULT_COLUMNS = [
  idColumn,
  patientColumn,
  testColumn,
  {
    key: 'completedAt',
    header: 'Reported',
    sortable: true,
    render: (row) => formatDateTime(row.completedAt),
  },
  {
    key: 'findings',
    header: 'Findings',
    render: (row) => {
      const summary = summarizeResults(row.results);
      return <ResultFlagBadge flag={summary.flag}>{summary.text}</ResultFlagBadge>;
    },
  },
  statusColumn,
];

/**
 * Lab orders work queue (`mode="orders"`) or reported results (`mode="results"`).
 * @param {{ mode: 'orders'|'results', version: number, canWrite: boolean, pendingOrderId: string|null,
 *   onView: Function, onStart?: Function, onEnterResult?: Function, onCancel?: Function, onCreate?: Function }} props
 */
const LabOrderTable = ({
  mode,
  version,
  canWrite,
  pendingOrderId,
  onView,
  onStart,
  onEnterResult,
  onCancel,
  onCreate,
}) => {
  const isResults = mode === 'results';
  const { orders, meta, loading, error, refresh, query, filtered } = useLabOrders({
    resulted: isResults,
    version,
  });

  const rowActions = (row) => {
    const open = OPEN_STATUSES.includes(row.status);
    const busy = pendingOrderId === row.id;
    return [
      {
        key: 'view',
        label: 'View result',
        icon: Eye,
        onClick: () => onView(row),
        hidden: !RESULTED_STATUSES.includes(row.status),
      },
      {
        key: 'start',
        label: 'Start processing',
        icon: Play,
        onClick: () => onStart?.(row),
        hidden: !canWrite || busy || row.status !== LAB_STATUS.PENDING,
      },
      {
        key: 'result',
        label: 'Enter result',
        icon: ClipboardPen,
        onClick: () => onEnterResult?.(row),
        hidden: !canWrite || busy || !open,
      },
      {
        key: 'cancel',
        label: 'Cancel order',
        icon: Ban,
        danger: true,
        onClick: () => onCancel?.(row),
        hidden: !canWrite || busy || !open,
      },
    ];
  };

  return (
    <DataTable
      caption={isResults ? 'Lab results' : 'Lab orders'}
      columns={isResults ? RESULT_COLUMNS : ORDER_COLUMNS}
      data={orders}
      loading={loading}
      error={error}
      onRetry={refresh}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search patient, test, order…',
      }}
      toolbar={
        <>
          <Select
            label="Order status"
            hideLabel
            placeholder="All statuses"
            options={isResults ? RESULTED_STATUS_OPTIONS : LAB_STATUS_OPTIONS}
            value={query.filters.status}
            onChange={(event) => query.setFilter('status', event.target.value)}
            containerClassName={styles.filter}
          />
          <Select
            label="Priority"
            hideLabel
            placeholder="All priorities"
            options={LAB_PRIORITY_OPTIONS}
            value={query.filters.priority}
            onChange={(event) => query.setFilter('priority', event.target.value)}
            containerClassName={styles.filter}
          />
        </>
      }
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta ?? undefined}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      rowActions={rowActions}
      onRowClick={isResults ? onView : undefined}
      emptyState={{
        icon: isResults ? TestTubes : FlaskConical,
        title: filtered
          ? 'No orders match your filters'
          : isResults
            ? 'No results reported yet'
            : 'No lab orders yet',
        description: filtered
          ? 'Try adjusting your search or filters.'
          : isResults
            ? 'Completed tests will appear here with their findings.'
            : 'Create a lab order to start the testing workflow.',
        action:
          canWrite && !isResults && !filtered && onCreate ? (
            <Button icon={Plus} onClick={onCreate}>
              New Lab Order
            </Button>
          ) : undefined,
      }}
    />
  );
};

export default LabOrderTable;
