import { useMemo } from 'react';
import { DoorOpen } from 'lucide-react';
import { Badge, Card, DataTable } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';
import { formatTime } from '@/utils/formatDate';
import { getReadinessMeta } from '../../utils/bedManagement';
import styles from './BedManagement.module.css';

const COLUMNS = [
  {
    key: 'patientName',
    header: 'Patient',
    primary: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span className={styles.cellPrimary}>{row.patientName}</span>
        <span className={styles.cellMuted}>{row.id}</span>
      </span>
    ),
  },
  {
    key: 'ward',
    header: 'Ward / bed',
    render: (row) => (
      <span className={styles.cellStack}>
        <span>{row.ward}</span>
        <span className={styles.cellMuted}>{row.bedNumber}</span>
      </span>
    ),
  },
  { key: 'doctorName', header: 'Doctor', hideOnMobile: true },
  {
    key: 'expectedAt',
    header: 'Discharge',
    render: (row) => <span className={styles.numeric}>{formatTime(row.expectedAt)}</span>,
  },
  {
    key: 'readiness',
    header: 'Readiness',
    render: (row) => {
      const meta = getReadinessMeta(row.readiness);
      return (
        <Badge variant={meta.variant} dot>
          {meta.label}
        </Badge>
      );
    },
  },
];

/** Planned discharges for today - the beds that will free up next. */
const ExpectedDischargesCard = ({ discharges = [], readyCount = 0, delayedCount = 0 }) => {
  const subtitle = useMemo(
    () =>
      `${formatNumber(discharges.length)} planned · ${formatNumber(readyCount)} ready · ${formatNumber(
        delayedCount,
      )} delayed`,
    [discharges.length, readyCount, delayedCount],
  );

  return (
    <Card title="Expected Discharges Today" subtitle={subtitle} padding="none">
      <DataTable
        className={styles.flatTable}
        columns={COLUMNS}
        data={discharges}
        caption="Expected discharges today"
        emptyState={{
          icon: DoorOpen,
          title: 'No discharges planned today',
          description: 'Discharges planned by the care teams appear here.',
        }}
      />
    </Card>
  );
};

export default ExpectedDischargesCard;
