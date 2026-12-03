import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { BedDouble, ClipboardList, Eye } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import DataTable from '@/components/common/DataTable';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatDate } from '@/utils/formatDate';
import { ACUITY_META } from '../../utils/doctor';
import styles from './Doctor.module.css';

const patientPath = (row) => buildPath(ROUTES.PATIENT_DETAILS, { id: row.patientId });

/**
 * Today's ward round: one row per inpatient under the doctor, sickest first.
 * @param {{ rounds: object[] }} props
 */
const RoundsTable = ({ rounds = [] }) => {
  const navigate = useNavigate();

  const columns = useMemo(
    () => [
      {
        key: 'patientName',
        header: 'Patient',
        primary: true,
        sortable: true,
        render: (row) => (
          <div className={styles.stack}>
            <Link to={patientPath(row)} className={styles.patientLink}>
              {row.patientName}
            </Link>
            <span className={styles.muted}>{row.diagnosis}</span>
          </div>
        ),
      },
      {
        key: 'bedNumber',
        header: 'Room / bed',
        sortable: true,
        render: (row) => (
          <div className={styles.stack}>
            <span className={styles.strong}>{row.bedNumber}</span>
            <span className={styles.muted}>{row.ward}</span>
          </div>
        ),
      },
      {
        key: 'admittedDay',
        header: 'Admitted',
        sortable: true,
        render: (row) => (
          <div className={styles.stack}>
            <span className={styles.strong}>Day {row.admittedDay}</span>
            <span className={styles.muted}>{formatDate(row.admittedAt, 'dayMonth')}</span>
          </div>
        ),
      },
      {
        key: 'acuity',
        header: 'Status',
        render: (row) => {
          const meta = ACUITY_META[row.acuity] ?? ACUITY_META.stable;
          return (
            <Badge variant={meta.variant} dot>
              {meta.label}
            </Badge>
          );
        },
      },
      {
        key: 'nextAction',
        header: 'Next action',
        hideOnMobile: true,
        render: (row) => (
          <span className={styles.nextAction}>
            <ClipboardList size={14} aria-hidden="true" />
            {row.nextAction}
          </span>
        ),
      },
    ],
    [],
  );

  const rowActions = (row) => [
    {
      key: 'view',
      label: `Open chart for ${row.patientName}`,
      icon: Eye,
      onClick: () => navigate(patientPath(row)),
    },
  ];

  return (
    <Card
      title="Today's Rounds"
      subtitle={`${rounds.length} inpatient${rounds.length === 1 ? '' : 's'} · sickest first`}
      padding="none"
      actions={
        <Button size="sm" variant="ghost" to={ROUTES.ADMISSIONS}>
          All admissions
        </Button>
      }
    >
      <DataTable
        className={styles.flatTable}
        columns={columns}
        data={rounds}
        clientSide
        pageSize={8}
        rowActions={rowActions}
        caption="Today's ward rounds"
        emptyState={{
          icon: BedDouble,
          title: 'No inpatients on your list',
          description: 'Patients admitted under your care will appear here.',
        }}
      />
    </Card>
  );
};

export default RoundsTable;
