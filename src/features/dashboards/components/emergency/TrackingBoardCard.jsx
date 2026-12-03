import { useMemo, useState } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { Ambulance, Clock, TriangleAlert, Users } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import DataTable from '@/components/common/DataTable';
import Tabs from '@/components/common/Tabs';
import { boardFilterTabs, filterBoard, toBoardRows } from '../../utils/emergency';
import EsiBadge from './EsiBadge';
import styles from './Emergency.module.css';

const WaitCell = ({ row }) => (
  <span className={clsx(styles.wait, row.overTarget && styles.breach)}>
    <span className={styles.waitValue}>
      {row.overTarget ? (
        <TriangleAlert size={14} aria-hidden="true" />
      ) : (
        <Clock size={14} aria-hidden="true" />
      )}
      {row.waitLabel}
      <span className="sr-only"> {row.waitContext}</span>
    </span>
    {row.overTarget ? (
      <span className={styles.breachText}>Over target ({row.targetLabel})</span>
    ) : (
      <span className={styles.muted}>Target {row.targetLabel}</span>
    )}
  </span>
);

const COLUMNS = [
  {
    key: 'bay',
    header: 'Bay',
    sortable: true,
    render: (row) => (
      <span className={styles.bay}>
        {row.bay}
        <span className={styles.muted}>{row.area}</span>
      </span>
    ),
  },
  {
    key: 'patientName',
    header: 'Patient',
    primary: true,
    sortable: true,
    render: (row) => (
      <span className={styles.patientCell}>
        <Link to={row.to} className={styles.patientLink}>
          {row.patientName}
        </Link>
        <span className={styles.muted}>
          {row.demographics}
          {row.mode === 'ambulance' && (
            <>
              {' · '}
              <Ambulance size={12} aria-hidden="true" /> Ambulance
            </>
          )}
        </span>
      </span>
    ),
  },
  { key: 'esi', header: 'ESI', sortable: true, render: (row) => <EsiBadge level={row.esi} /> },
  { key: 'complaint', header: 'Chief complaint' },
  {
    key: 'arrivalAt',
    header: 'Arrived',
    sortable: true,
    hideOnMobile: true,
    render: (row) => row.arrival,
  },
  {
    key: 'waitMinutes',
    header: 'Wait',
    sortable: true,
    render: (row) => <WaitCell row={row} />,
  },
  {
    key: 'clinicianName',
    header: 'Clinician',
    hideOnMobile: true,
    render: (row) =>
      row.clinicianName ?? <span className={styles.unassigned}>Not yet assigned</span>,
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    accessor: (row) => row.statusMeta.label,
    render: (row) => (
      <Badge variant={row.statusMeta.variant} dot>
        {row.statusMeta.label}
      </Badge>
    ),
  },
];

/** Live ED tracking board: every patient in the department with acuity, wait and journey status. */
const TrackingBoardCard = ({ board }) => {
  const [filter, setFilter] = useState('all');
  const rows = useMemo(() => toBoardRows(board), [board]);
  const tabs = useMemo(() => boardFilterTabs(rows), [rows]);
  const visible = useMemo(() => filterBoard(rows, filter), [rows, filter]);
  const breaches = rows.filter((row) => row.overTarget && row.status === 'waiting').length;

  return (
    <Card
      title="ED Tracking Board"
      subtitle="Sorted by acuity, then arrival time"
      actions={
        breaches > 0 ? (
          <Badge variant="danger">{breaches} waiting over target</Badge>
        ) : (
          <Badge variant="success">All waits within target</Badge>
        )
      }
      padding="none"
    >
      <div className={styles.boardFilters}>
        <Tabs
          tabs={tabs}
          active={filter}
          onChange={setFilter}
          variant="pills"
          label="Filter tracking board by status"
        />
      </div>
      <DataTable
        columns={COLUMNS}
        data={visible}
        clientSide
        pageSize={15}
        caption="Emergency department tracking board"
        emptyState={{
          icon: Users,
          title: 'No patients in this view',
          description: 'Try another status filter.',
        }}
      />
    </Card>
  );
};

export default TrackingBoardCard;
