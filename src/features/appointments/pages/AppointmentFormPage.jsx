import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, ErrorState } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES, buildPath } from '@/constants/routes';
import { toInputDate } from '@/utils/formatDate';
import { createAppointmentSchema } from '@/validations/appointmentValidation';
import { useCareTeamOptions, usePatientLookup } from '@/features/patients/patientHooks';
import FormSkeleton from '@/features/patients/components/FormSkeleton';
import { useAppointmentDetails, useAppointmentFormSubmit } from '../appointmentHooks';
import { isActiveAppointment, toAppointmentFormValues } from '../appointmentUtils';
import AppointmentForm from '../components/AppointmentForm';

const DATE_PARAM = /^\d{4}-\d{2}-\d{2}$/;

/** Create (`/appointments/new`) and edit (`/appointments/:id/edit`) appointment screen. */
const AppointmentFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const careTeam = useCareTeamOptions();
  const handleSubmit = useAppointmentFormSubmit(id);
  const { appointment, loading, error, notFound, reload } = useAppointmentDetails(id);

  const prefillPatientId = isEdit ? null : searchParams.get('patientId');
  const prefillDate = searchParams.get('date');
  const { patient: prefillPatient } = usePatientLookup(prefillPatientId);

  const validationSchema = useMemo(() => createAppointmentSchema({ isEdit }), [isEdit]);
  const initialValues = useMemo(
    () =>
      toAppointmentFormValues(appointment, {
        patientId: prefillPatientId ?? '',
        date: prefillDate && DATE_PARAM.test(prefillDate) ? prefillDate : undefined,
      }),
    [appointment, prefillPatientId, prefillDate],
  );
  const initialPatient = useMemo(() => {
    if (appointment)
      return {
        id: appointment.patientId,
        name: appointment.patientName,
        phone: appointment.patientPhone,
      };
    return prefillPatient;
  }, [appointment, prefillPatient]);

  const backPath = isEdit ? buildPath(ROUTES.APPOINTMENT_DETAILS, { id }) : ROUTES.APPOINTMENTS;
  const locked = appointment && !isActiveAppointment(appointment);

  const renderContent = () => {
    if (isEdit && error) {
      return (
        <Card>
          <ErrorState
            title={notFound ? 'Appointment not found' : 'Unable to load appointment'}
            message={
              notFound
                ? 'This appointment may have been removed or the link is incorrect.'
                : error.message
            }
            onRetry={notFound ? undefined : reload}
          />
        </Card>
      );
    }
    if (isEdit && (loading || !appointment)) return <FormSkeleton sections={3} fields={4} />;
    if (locked) {
      return (
        <Card>
          <ErrorState
            title="This appointment can no longer be edited"
            message="Completed, cancelled and no-show appointments are read-only."
            action={
              <Button variant="outline" size="sm" to={backPath}>
                View appointment
              </Button>
            }
          />
        </Card>
      );
    }
    return (
      <AppointmentForm
        key={id ?? 'new'}
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
        onCancel={() => navigate(backPath)}
        submitLabel={isEdit ? 'Save Changes' : 'Book Appointment'}
        careTeam={careTeam}
        initialPatient={initialPatient}
        appointmentId={id}
        minDate={isEdit ? undefined : toInputDate(new Date())}
        requireChanges={isEdit}
      />
    );
  };

  return (
    <PageContainer
      title={isEdit ? 'Edit Appointment' : 'New Appointment'}
      subtitle={
        isEdit
          ? appointment && `${appointment.id} · ${appointment.patientName}`
          : 'Book a visit for a patient. Fields marked * are required.'
      }
      actions={
        <Button variant="ghost" icon={ArrowLeft} to={backPath}>
          {isEdit ? 'Back to appointment' : 'Back to appointments'}
        </Button>
      }
    >
      {renderContent()}
    </PageContainer>
  );
};

export default AppointmentFormPage;
