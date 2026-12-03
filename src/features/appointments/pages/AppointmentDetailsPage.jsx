import { useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  DoorOpen,
  Pencil,
  Phone,
  Stethoscope,
  Tag,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  SkeletonCard,
  StatusBadge,
} from '@/components/common';
import { PainMapSummary } from '@/components/appointment/painMap';
import PageContainer from '@/components/layout/PageContainer';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { formatDateTime } from '@/utils/formatDate';
import PatientIdentity from '@/features/patients/components/PatientIdentity';
import { useAppointmentDetails, useAppointmentStatus } from '../appointmentHooks';
import { formatTimeRange, isActiveAppointment } from '../appointmentUtils';
import { formatDayTitle, formatShortMonth } from '../calendarFormat';
import AppointmentStatusActions from '../components/AppointmentStatusActions';
import styles from './AppointmentDetailsPage.module.css';

const AppointmentDetailsPage = () => {
  const { id } = useParams();
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.APPOINTMENTS_WRITE);
  const canViewPatient = can(PERMISSIONS.PATIENTS_READ);
  const { appointment, loading, error, notFound, reload } = useAppointmentDetails(id);
  const { changeStatus, pending } = useAppointmentStatus();
  const confirmDialog = useModal();

  const backButton = (
    <Button variant="ghost" icon={ArrowLeft} to={ROUTES.APPOINTMENTS}>
      All appointments
    </Button>
  );

  if (error) {
    return (
      <PageContainer title="Appointment" actions={backButton}>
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
      </PageContainer>
    );
  }

  if (loading || !appointment) {
    return (
      <PageContainer title="Appointment Details" actions={backButton}>
        <SkeletonCard lines={3} />
        <div className="grid grid-2">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
      </PageContainer>
    );
  }

  const start = new Date(appointment.date);
  const editable = canWrite && isActiveAppointment(appointment);
  const confirmAction = confirmDialog.data;

  const handleConfirm = async () => {
    const updated = await changeStatus(appointment, confirmAction.status);
    if (updated) confirmDialog.close();
  };

  return (
    <PageContainer
      title="Appointment Details"
      documentTitle={`Appointment ${appointment.id}`}
      subtitle={<span className="mono">{appointment.id}</span>}
      actions={backButton}
    >
      <section className={styles.summary} aria-labelledby="appointment-when">
        <div className={styles.dateBlock} aria-hidden="true">
          <span className={styles.month}>{formatShortMonth(start)}</span>
          <span className={styles.day}>{start.getDate()}</span>
        </div>
        <div className={styles.summaryBody}>
          <div className={styles.titleRow}>
            <h2 id="appointment-when" className={styles.when}>
              {formatDayTitle(start)}
            </h2>
            <StatusBadge status={appointment.status} />
          </div>
          <ul className={styles.facts}>
            <li>
              <Clock size={15} aria-hidden="true" /> {formatTimeRange(appointment)} (
              {appointment.duration} min)
            </li>
            <li>
              <Tag size={15} aria-hidden="true" /> {appointment.type}
            </li>
            <li>
              <DoorOpen size={15} aria-hidden="true" /> Room {appointment.room || '—'}
            </li>
          </ul>
        </div>
        {canWrite && (
          <div className={styles.actions}>
            {editable && (
              <Button
                variant="outline"
                icon={Pencil}
                to={buildPath(ROUTES.APPOINTMENT_EDIT, { id: appointment.id })}
              >
                Edit
              </Button>
            )}
            <AppointmentStatusActions
              status={appointment.status}
              pendingStatus={pending?.status}
              onChange={(status) => changeStatus(appointment, status)}
              onConfirmRequest={confirmDialog.open}
            />
          </div>
        )}
      </section>

      <div className="grid grid-2">
        <Card
          title="Patient"
          actions={
            canViewPatient && (
              <Button
                variant="ghost"
                size="sm"
                iconRight={ArrowRight}
                to={buildPath(ROUTES.PATIENT_DETAILS, { id: appointment.patientId })}
              >
                View profile
              </Button>
            )
          }
        >
          <div className={styles.person}>
            <PatientIdentity
              name={appointment.patientName}
              secondary={appointment.patientId}
              size="md"
            />
            <p className={styles.personMeta}>
              <Phone size={14} aria-hidden="true" />
              <span className="mono">{appointment.patientPhone || '—'}</span>
            </p>
          </div>
        </Card>

        <Card title="Doctor">
          <div className={styles.person}>
            <PatientIdentity
              name={appointment.doctorName}
              secondary={appointment.departmentName}
              size="md"
            />
            <p className={styles.personMeta}>
              <Stethoscope size={14} aria-hidden="true" />
              <span>{appointment.departmentName || '—'}</span>
            </p>
          </div>
        </Card>

        <Card title="Visit details">
          <dl className="detail-list">
            <div className={styles.wide}>
              <dt>Reason for visit</dt>
              <dd>{appointment.reason || '—'}</dd>
            </div>
            <div className={styles.wide}>
              <dt>Notes</dt>
              <dd className={styles.notes}>{appointment.notes || 'No notes added.'}</dd>
            </div>
          </dl>
        </Card>

        <Card title="Pain & symptoms" className={styles.wideCard}>
          <PainMapSummary
            areas={appointment.painAreas}
            gender={appointment.bodyGender || undefined}
            description={appointment.painDescription}
            severity={appointment.painSeverity}
            duration={appointment.painDuration}
            type={appointment.painType}
            emptyText="No pain areas were recorded for this visit."
          />
        </Card>

        <Card title="Activity">
          <dl className="detail-list">
            <div>
              <dt>Booked on</dt>
              <dd>{formatDateTime(appointment.createdAt)}</dd>
            </div>
            <div>
              <dt>Last updated</dt>
              <dd>{formatDateTime(appointment.updatedAt ?? appointment.createdAt)}</dd>
            </div>
            <div>
              <dt>Starts</dt>
              <dd>{formatDateTime(appointment.date)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={appointment.status} size="sm" />
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDialog.isOpen}
        title={confirmAction?.confirm.title}
        message={confirmAction?.confirm.message}
        confirmLabel={confirmAction?.confirm.confirmLabel}
        cancelLabel={confirmAction?.confirm.cancelLabel}
        loading={Boolean(pending)}
        onConfirm={handleConfirm}
        onCancel={confirmDialog.close}
      />
    </PageContainer>
  );
};

export default AppointmentDetailsPage;
