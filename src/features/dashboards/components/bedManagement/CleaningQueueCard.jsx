import { useMemo } from 'react';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { Badge, Card, DataTable, ProgressBar } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';
import {
  countOverdueCleaning,
  describeTurnover,
  formatDuration,
  getCleaningStatusMeta,
} from '../../utils/bedManagement';
import styles from './BedManagement.module.css';

const STATE_ICONS = { overdue: AlertTriangle, due: Clock, on_track: CheckCircle2 };

const TurnoverTimer = ({ elapsedMinutes, targetMinutes }) => {
  const status = describeTurnover(elapsedMinutes, targetMinutes);
  const Icon = STATE_ICONS[status.state];
  return (
    <div className={styles.timer}>
      <ProgressBar
        value={elapsedMinutes}
        max={targetMinutes}
        variant={status.tone}
        size="sm"
        label={`${formatDuration(elapsedMinutes)} of ${formatDuration(targetMinutes)} target`}
      />
      <span className={clsx(styles.timerText, styles[`tone-${status.tone}`])}>
        <Icon size={13} aria-hidden="true" />
        {status.label}
      </span>
    </div>
  );
};

const COLUMNS = [
  {
    key: 'bedNumber',
    header: 'Bed',
    primary: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span className={styles.cellPrimary}>{row.bedNumber}</span>
        <span className={styles.cellMuted}>{row.ward}</span>
      </span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => {
      const meta = getCleaningStatusMeta(row.status);
      return (
        <Badge variant={meta.variant} dot>
          {meta.label}
        </Badge>
      );
    },
  },
  {
    key: 'elapsedMinutes',
    header: 'Elapsed vs target',
    render: (row) => (
      <TurnoverTimer elapsedMinutes={row.elapsedMinutes} targetMinutes={row.targetMinutes} />
    ),
  },
];

/** Vacated beds waiting for housekeeping, longest-running (relative to target) first. */
const CleaningQueueCard = ({ queue = [] }) => {
  const overdue = useMemo(() => countOverdueCleaning(queue), [queue]);

  return (
    <Card
      title="Cleaning & Turnover Queue"
      subtitle={`${formatNumber(queue.length)} beds in housekeeping · ${formatNumber(overdue)} over target`}
      padding="none"
    >
      <DataTable
        className={styles.flatTable}
        columns={COLUMNS}
        data={queue}
        rowKey="bedId"
        caption="Cleaning and turnover queue"
        emptyState={{
          icon: Sparkles,
          title: 'Housekeeping queue is clear',
          description: 'Beds appear here as soon as a patient is discharged or transferred.',
        }}
      />
    </Card>
  );
};

export default CleaningQueueCard;
