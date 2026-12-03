import { useMemo } from 'react';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { CalendarPlus, Eye, Pencil, XCircle } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import { StatusBadge } from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import DataTable from '@/components/common/DataTable';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { usePermission } from '@/hooks/usePermission';
import { formatDate, formatTime, isSameDay } from '@/utils/formatDate';
import styles from './Dashboard.module.css';

const CANCELLABLE = [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED];

/**
 * @param {{ appointments: object[], loading?: boolean, onCancel: (appointment) => void }} props
 */
const UpcomingAppointments = ({ appointments = [], loading, onCancel }) => {
  const navigate = useNavigate();
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.APPOINTMENTS_WRITE);

  const columns = useMemo(
    () => [
      {
        key: 'date',
        header: 'Time',
        primary: true,
        render: (row) => (
          <div className={styles.timeCell}>
            <strong>{formatTime(row.date)}</strong>
            <span>
              {isSameDay(row.date, new Date()) ? 'Today' : formatDate(row.date, 'dayMonth')}
            </span>
          </div>
        ),
      },
      {
        key: 'patientName',
        header: 'Patient',
        render: (row) => (
          <div className={styles.personCell}>
            <Avatar name={row.patientName} size="sm" />
            <span>{row.patientName}</span>
          </div>
        ),
      },
      { key: 'doctorName', header: 'Doctor' },
      { key: 'departmentName', header: 'Department', hideOnMobile: true },
      { key: 'room', header: 'Room', hideOnMobile: true },
      { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    ],
    [],
  );

  const rowActions = (row) => [
    {
      key: 'view',
      label: 'View appointment',
      icon: Eye,
      onClick: () => navigate(buildPath(ROUTES.APPOINTMENT_DETAILS, { id: row.id })),
    },
    {
      key: 'edit',
      label: 'Edit appointment',
      icon: Pencil,
      hidden: !canWrite,
      onClick: () => navigate(buildPath(ROUTES.APPOINTMENT_EDIT, { id: row.id })),
    },
    {
      key: 'cancel',
      label: 'Cancel appointment',
      icon: XCircle,
      danger: true,
      hidden: !canWrite || !CANCELLABLE.includes(row.status),
      onClick: () => onCancel(row),
    },
  ];

  return (
    <Card
      title="Upcoming Appointments"
      subtitle="Next scheduled visits across all departments"
      padding="none"
      actions={
        <Button size="sm" variant="ghost" to={ROUTES.APPOINTMENTS}>
          View all
        </Button>
      }
    >
      <DataTable
        className={styles.flatTable}
        columns={columns}
        data={appointments}
        loading={loading}
        rowActions={rowActions}
        caption="Upcoming appointments"
        emptyState={{
          icon: CalendarPlus,
          title: 'No appointments scheduled',
          description: 'There are no upcoming appointments right now.',
          action: canWrite ? (
            <Button size="sm" icon={CalendarPlus} to={ROUTES.APPOINTMENT_NEW}>
              Create Appointment
            </Button>
          ) : null,
        }}
      />
    </Card>
  );
};

export default UpcomingAppointments;
