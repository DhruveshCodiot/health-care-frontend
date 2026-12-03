import { useMemo, useState } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { Check, Pill } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import DataTable from '@/components/common/DataTable';
import Tabs from '@/components/common/Tabs';
import { filterMar, marFilterTabs, toMarRows } from '../../utils/nurseStation';
import styles from './NurseStation.module.css';

const buildColumns = (onMarkGiven) => [
  {
    key: 'scheduledAt',
    header: 'Time',
    render: (row) => (
      <span className={styles.time}>
        {row.time}
        <span className={row.status === 'overdue' ? styles.lateText : styles.muted}>
          {row.timing}
        </span>
      </span>
    ),
  },
  {
    key: 'patientName',
    header: 'Patient',
    primary: true,
    render: (row) => (
      <span className={styles.stack}>
        <Link to={row.to} className={styles.link}>
          {row.patientName}
        </Link>
        <span className={styles.muted}>Bed {row.bedNumber}</span>
      </span>
    ),
  },
  {
    key: 'medication',
    header: 'Medication',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.medName}>
          {row.medication}
          {row.highAlert && (
            <Badge variant="danger" size="sm">
              High-alert
            </Badge>
          )}
        </span>
        <span className={styles.muted}>{row.frequency}</span>
      </span>
    ),
  },
  {
    key: 'dose',
    header: 'Dose / route',
    render: (row) => (
      <span className={styles.dose}>
        {row.dose} · {row.route}
      </span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <span className={styles.stack}>
        <Badge variant={row.statusMeta.variant} dot>
          {row.statusMeta.label}
        </Badge>
        {row.givenBy && <span className={styles.muted}>by {row.givenBy}</span>}
      </span>
    ),
  },
  {
    key: 'action',
    header: 'Action',
    align: 'right',
    render: (row) =>
      row.canAdminister ? (
        <Button
          size="sm"
          variant={row.status === 'overdue' ? 'primary' : 'outline'}
          icon={Check}
          onClick={() => onMarkGiven(row)}
          aria-label={`Mark ${row.medication} given for ${row.patientName}`}
        >
          Mark given
        </Button>
      ) : row.recordedLocally ? (
        <span className={styles.recorded}>
          <Check size={12} aria-hidden="true" /> Recorded
        </span>
      ) : null,
  },
];

/** Medication administration record for the coming hours with a "Mark given" action. */
const MedicationScheduleCard = ({ medications, onMarkGiven }) => {
  const [filter, setFilter] = useState('all');
  const rows = useMemo(() => toMarRows(medications), [medications]);
  const tabs = useMemo(() => marFilterTabs(rows), [rows]);
  const visible = useMemo(() => filterMar(rows, filter), [rows, filter]);
  const columns = useMemo(() => buildColumns(onMarkGiven), [onMarkGiven]);

  return (
    <Card
      title="Medication Administration"
      subtitle="MAR for the last 3 and next 4 hours"
      padding="none"
    >
      <div className={styles.filters}>
        <Tabs
          tabs={tabs}
          active={filter}
          onChange={setFilter}
          variant="pills"
          label="Filter medications by status"
        />
      </div>
      <DataTable
        columns={columns}
        data={visible}
        clientSide
        pageSize={10}
        caption="Medication administration schedule"
        emptyState={{ icon: Pill, title: 'No medications in this view' }}
      />
    </Card>
  );
};

export default MedicationScheduleCard;
