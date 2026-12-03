import { Link } from '@/routes/workspaceNavigation';
import { ClipboardCheck } from 'lucide-react';
import { Badge, Card, DataTable } from '@/components/common';
import { ROUTES } from '@/constants/routes';
import { formatNumber } from '@/utils/formatCurrency';
import { formatTime } from '@/utils/formatDate';
import {
  ADMISSION_SOURCE_LABELS,
  formatWaitingSince,
  getPriorityMeta,
} from '../../utils/bedManagement';
import styles from './BedManagement.module.css';

const COLUMNS = [
  {
    key: 'patientName',
    header: 'Patient',
    primary: true,
    render: (row) => (
      <span className={styles.cellStack}>
        <span className={styles.cellPrimary}>{row.patientName}</span>
        <span className={styles.cellMuted}>{row.patientId}</span>
      </span>
    ),
  },
  {
    key: 'source',
    header: 'Source',
    render: (row) => (
      <span className={styles.sourceTag}>{ADMISSION_SOURCE_LABELS[row.source] ?? row.source}</span>
    ),
  },
  {
    key: 'requestedWard',
    header: 'Requested ward',
    render: (row) => (
      <span className={styles.cellStack}>
        <span>{row.requestedWard}</span>
        <span className={styles.cellMuted}>{formatNumber(row.bedsAvailable)} beds free</span>
      </span>
    ),
  },
  {
    key: 'requestedAt',
    header: 'Waiting',
    render: (row) => (
      <span className={styles.cellStack}>
        <span className={styles.numeric}>{formatWaitingSince(row.requestedAt)}</span>
        <span className={styles.cellMuted}>since {formatTime(row.requestedAt)}</span>
      </span>
    ),
  },
  {
    key: 'priority',
    header: 'Priority',
    render: (row) => {
      const meta = getPriorityMeta(row.priority);
      return (
        <Badge variant={meta.variant} dot>
          {meta.label}
        </Badge>
      );
    },
  },
];

/** Patients with an admission decision who are still waiting for a bed. */
const AdmissionQueueCard = ({ queue = [], showAdmissionsLink = true }) => (
  <Card
    title="Admission Queue"
    subtitle={`${formatNumber(queue.length)} patients awaiting a bed · most urgent first`}
    padding="none"
    actions={
      showAdmissionsLink && (
        <Link to={ROUTES.ADMISSIONS} className={styles.cardLink}>
          Admissions
        </Link>
      )
    }
  >
    <DataTable
      className={styles.flatTable}
      columns={COLUMNS}
      data={queue}
      caption="Admission queue"
      emptyState={{
        icon: ClipboardCheck,
        title: 'No one is waiting for a bed',
        description: 'New admission requests appear here until a bed is assigned.',
      }}
    />
  </Card>
);

export default AdmissionQueueCard;
