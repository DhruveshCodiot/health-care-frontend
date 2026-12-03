import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { CalendarPlus, CalendarX2 } from 'lucide-react';
import { Button, DataTable, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatDate } from '@/utils/formatDate';
import { formatTimeRange } from '@/features/appointments/appointmentUtils';
import { usePatientAppointments } from '../../patientHooks';

const COLUMNS = [
  {
    key: 'date',
    header: 'Date',
    sortable: true,
    primary: true,
    render: (row) => (
      <div>
        <div>{formatDate(row.date)}</div>
        <div className="text-muted">{formatTimeRange(row)}</div>
      </div>
    ),
  },
  { key: 'doctorName', header: 'Doctor', sortable: true },
  { key: 'departmentName', header: 'Department', sortable: true, hideOnMobile: true },
  { key: 'type', header: 'Type', sortable: true },
  { key: 'reason', header: 'Reason', hideOnMobile: true },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusBadge status={row.status} />,
  },
];

/** Every appointment for the patient, newest first. */
const PatientAppointmentsTab = ({ patientId, canBook }) => {
  const navigate = useNavigate();
  const { data, meta, loading, error, reload } = usePatientAppointments(patientId);
  const bookPath = `${ROUTES.APPOINTMENT_NEW}?patientId=${encodeURIComponent(patientId)}`;
  const bookButton = canBook && (
    <Button size="sm" icon={CalendarPlus} to={bookPath}>
      Book Appointment
    </Button>
  );

  return (
    <DataTable
      title={
        meta
          ? `Appointments · ${meta.upcoming} upcoming, ${meta.completed} completed`
          : 'Appointments'
      }
      caption="Patient appointments"
      columns={COLUMNS}
      data={data ?? []}
      loading={loading}
      error={error}
      onRetry={reload}
      clientSide
      toolbar={bookButton}
      onRowClick={(row) => navigate(buildPath(ROUTES.APPOINTMENT_DETAILS, { id: row.id }))}
      emptyState={{
        icon: CalendarX2,
        title: 'No appointments scheduled',
        description: 'This patient has no past or upcoming appointments.',
        action: bookButton,
      }}
    />
  );
};

export default PatientAppointmentsTab;
