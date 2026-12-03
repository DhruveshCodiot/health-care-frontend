import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { CalendarDays, CalendarPlus, List } from 'lucide-react';
import { Button, ConfirmDialog, TabPanel, Tabs } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { useCareTeamOptions } from '@/features/patients/patientHooks';
import { APPOINTMENT_VIEWS, STATUS_ACTIONS } from '../appointmentConstants';
import {
  useAppointmentCalendar,
  useAppointmentList,
  useAppointmentQuery,
  useAppointmentStatus,
} from '../appointmentHooks';
import AppointmentCalendar from '../components/AppointmentCalendar';
import AppointmentFilters from '../components/AppointmentFilters';
import AppointmentsTable from '../components/AppointmentsTable';

const TAB_PREFIX = 'appointments-view';
const VIEW_TABS = [
  { key: APPOINTMENT_VIEWS.LIST, label: 'List', icon: List },
  { key: APPOINTMENT_VIEWS.CALENDAR, label: 'Calendar', icon: CalendarDays },
];
const CANCEL_ACTION = STATUS_ACTIONS.find(
  (action) => action.status === APPOINTMENT_STATUS.CANCELLED,
);

const ListView = ({ query, canEdit, canCreate, onCancel }) => {
  const navigate = useNavigate();
  const list = useAppointmentList(query.listParams);

  return (
    <AppointmentsTable
      appointments={list.appointments}
      meta={list.meta}
      loading={list.loading}
      error={list.error}
      onRetry={list.reload}
      query={query}
      canEdit={canEdit}
      onView={(row) => navigate(buildPath(ROUTES.APPOINTMENT_DETAILS, { id: row.id }))}
      onEdit={(row) => navigate(buildPath(ROUTES.APPOINTMENT_EDIT, { id: row.id }))}
      onCancel={onCancel}
      emptyState={
        query.hasActiveFilters
          ? {
              title: 'No appointments found',
              description: 'No appointments match your search or filters.',
            }
          : {
              title: 'No appointments scheduled',
              description: 'Book an appointment to get started.',
              action: canCreate && (
                <Button icon={CalendarPlus} to={ROUTES.APPOINTMENT_NEW}>
                  Create Appointment
                </Button>
              ),
            }
      }
    />
  );
};

const CalendarView = ({ query, canCreate }) => {
  const navigate = useNavigate();
  const initialMonth = query.filters.date ? new Date(`${query.filters.date}T00:00`) : undefined;
  const calendar = useAppointmentCalendar(query.calendarFilters, initialMonth);

  return (
    <AppointmentCalendar
      month={calendar.month}
      appointmentsByDay={calendar.appointmentsByDay}
      total={calendar.total}
      loading={calendar.loading}
      error={calendar.error}
      onRetry={calendar.reload}
      onPrevious={calendar.previousMonth}
      onNext={calendar.nextMonth}
      onToday={() => calendar.goToMonth(new Date())}
      onOpenAppointment={(appointment) =>
        navigate(buildPath(ROUTES.APPOINTMENT_DETAILS, { id: appointment.id }))
      }
      onCreate={
        canCreate ? (dateKey) => navigate(`${ROUTES.APPOINTMENT_NEW}?date=${dateKey}`) : undefined
      }
    />
  );
};

const AppointmentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.APPOINTMENTS_WRITE);
  const query = useAppointmentQuery();
  const careTeam = useCareTeamOptions();
  const cancelDialog = useModal();
  const { changeStatus, pending } = useAppointmentStatus();

  const view =
    searchParams.get('view') === APPOINTMENT_VIEWS.CALENDAR
      ? APPOINTMENT_VIEWS.CALENDAR
      : APPOINTMENT_VIEWS.LIST;
  const changeView = useCallback(
    (next) =>
      setSearchParams(
        (params) => {
          params.set('view', next);
          return params;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const confirmCancel = async () => {
    const updated = await changeStatus(cancelDialog.data, APPOINTMENT_STATUS.CANCELLED);
    if (updated) cancelDialog.close();
  };

  return (
    <PageContainer
      title="Appointments"
      subtitle="Schedule, track and manage patient appointments."
      actions={
        canWrite && (
          <Button icon={CalendarPlus} to={ROUTES.APPOINTMENT_NEW}>
            New Appointment
          </Button>
        )
      }
    >
      <Tabs
        tabs={VIEW_TABS}
        active={view}
        onChange={changeView}
        variant="pills"
        label="Appointment views"
        idPrefix={TAB_PREFIX}
      />

      <AppointmentFilters
        query={query}
        careTeam={careTeam}
        showDate={view === APPOINTMENT_VIEWS.LIST}
      />

      <TabPanel idPrefix={TAB_PREFIX} tabKey={view}>
        {view === APPOINTMENT_VIEWS.CALENDAR ? (
          <CalendarView query={query} canCreate={canWrite} />
        ) : (
          <ListView
            query={query}
            canEdit={canWrite}
            canCreate={canWrite}
            onCancel={cancelDialog.open}
          />
        )}
      </TabPanel>

      <ConfirmDialog
        open={cancelDialog.isOpen}
        title={CANCEL_ACTION.confirm.title}
        message={
          cancelDialog.data
            ? `${cancelDialog.data.patientName} with ${cancelDialog.data.doctorName}. ${CANCEL_ACTION.confirm.message}`
            : CANCEL_ACTION.confirm.message
        }
        confirmLabel={CANCEL_ACTION.confirm.confirmLabel}
        cancelLabel={CANCEL_ACTION.confirm.cancelLabel}
        loading={Boolean(pending)}
        onConfirm={confirmCancel}
        onCancel={cancelDialog.close}
      />
    </PageContainer>
  );
};

export default AppointmentsPage;
