import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { Footprints, LogIn, TriangleAlert, Users } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import DataTable from '@/components/common/DataTable';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatTime } from '@/utils/formatDate';
import {
  LONG_WAIT_MINUTES,
  QUEUE_STATUS_META,
  canCheckIn,
  isLongWait,
} from '../../utils/frontDesk';
import styles from './FrontDesk.module.css';

const WaitCell = ({ visit }) => {
  if (visit.waitMinutes === null || visit.waitMinutes === undefined) {
    return <span className={styles.muted}>—</span>;
  }
  const long = isLongWait(visit);
  return (
    <span className={clsx(styles.wait, long && styles.waitLong)}>
      {long && <TriangleAlert size={14} aria-hidden="true" />}
      {visit.waitMinutes} min
      {long && <span className={styles.waitNote}>Long wait</span>}
    </span>
  );
};

/**
 * Today's reception queue. Expected visits can be checked in from the row.
 * @param {{ queue: object[], onCheckIn: (visit: object) => void }} props
 */
const CheckInQueue = ({ queue = [], onCheckIn }) => {
  const columns = useMemo(
    () => [
      {
        key: 'token',
        header: 'Token',
        sortable: true,
        width: 72,
        render: (visit) => <span className={styles.token}>{visit.token}</span>,
      },
      {
        key: 'patientName',
        header: 'Patient',
        primary: true,
        sortable: true,
        render: (visit) => (
          <div className={styles.stack}>
            <Link
              to={buildPath(ROUTES.PATIENT_DETAILS, { id: visit.patientId })}
              className={styles.patientLink}
            >
              {visit.patientName}
            </Link>
            <span className={styles.muted}>{visit.reason}</span>
          </div>
        ),
      },
      {
        key: 'appointmentTime',
        header: 'Appt.',
        sortable: true,
        accessor: (visit) => visit.appointmentTime ?? visit.arrivalAt,
        render: (visit) =>
          visit.appointmentTime ? (
            formatTime(visit.appointmentTime)
          ) : (
            <Badge variant="purple" size="sm">
              <Footprints size={12} aria-hidden="true" />
              Walk-in
            </Badge>
          ),
      },
      {
        key: 'doctorName',
        header: 'Doctor',
        sortable: true,
        hideOnMobile: true,
        render: (visit) => (
          <div className={styles.stack}>
            <span className={styles.strong}>{visit.doctorName}</span>
            <span className={styles.muted}>{visit.departmentName}</span>
          </div>
        ),
      },
      {
        key: 'arrivalAt',
        header: 'Arrived',
        render: (visit) => (visit.arrivalAt ? formatTime(visit.arrivalAt) : '—'),
      },
      {
        key: 'waitMinutes',
        header: 'Waiting',
        sortable: true,
        render: (visit) => <WaitCell visit={visit} />,
      },
      {
        key: 'status',
        header: 'Status',
        render: (visit) => {
          const meta = QUEUE_STATUS_META[visit.status] ?? QUEUE_STATUS_META.expected;
          return (
            <Badge variant={meta.variant} dot>
              {meta.label}
            </Badge>
          );
        },
      },
      {
        key: 'action',
        header: 'Action',
        align: 'right',
        render: (visit) =>
          canCheckIn(visit) ? (
            <Button
              size="sm"
              variant="outline"
              icon={LogIn}
              onClick={() => onCheckIn(visit)}
              aria-label={`Check in ${visit.patientName}`}
            >
              Check in
            </Button>
          ) : null,
      },
    ],
    [onCheckIn],
  );

  return (
    <Card
      title="Check-in Queue"
      subtitle={`Active visits first · waits over ${LONG_WAIT_MINUTES} min are flagged`}
      padding="none"
    >
      <DataTable
        className={styles.flatTable}
        columns={columns}
        data={queue}
        clientSide
        pageSize={10}
        caption="Check-in queue"
        emptyState={{
          icon: Users,
          title: 'Queue is empty',
          description: 'No appointments or walk-ins for today yet.',
        }}
      />
    </Card>
  );
};

export default CheckInQueue;
