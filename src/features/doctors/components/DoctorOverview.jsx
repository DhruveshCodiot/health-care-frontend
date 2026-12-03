import { Link } from '@/routes/workspaceNavigation';
import { CalendarX2 } from 'lucide-react';
import { Card, EmptyState, ErrorState, Skeleton, StatusBadge } from '@/components/common';
import { GENDER_OPTIONS } from '@/constants/status';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate, formatTime } from '@/utils/formatDate';
import { formatExperience } from '../doctorHelpers';
import styles from './DoctorTabs.module.css';

const genderLabel = (value) =>
  GENDER_OPTIONS.find((option) => option.value === value)?.label ?? '—';

/** Overview tab: biography, professional details and the next appointments. */
const DoctorOverview = ({ doctor, upcoming }) => (
  <div className={styles.overview}>
    <Card title="About">
      <p className={styles.bio}>
        {doctor.bio || 'No biography has been added for this doctor yet.'}
      </p>
      <dl className="detail-list">
        <div>
          <dt>Doctor ID</dt>
          <dd className="mono">{doctor.id}</dd>
        </div>
        <div>
          <dt>Gender</dt>
          <dd>{genderLabel(doctor.gender)}</dd>
        </div>
        <div>
          <dt>Specialization</dt>
          <dd>{doctor.specialization}</dd>
        </div>
        <div>
          <dt>Qualification</dt>
          <dd>{doctor.qualification || '—'}</dd>
        </div>
        <div>
          <dt>Experience</dt>
          <dd>{formatExperience(doctor.experience)}</dd>
        </div>
        <div>
          <dt>Consultation fee</dt>
          <dd>{formatCurrency(doctor.consultationFee)}</dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd>
            <Link
              to={buildPath(ROUTES.DEPARTMENT_DETAILS, { id: doctor.departmentId })}
              className={styles.link}
            >
              {doctor.departmentName}
            </Link>
          </dd>
        </div>
        <div>
          <dt>Room</dt>
          <dd>{doctor.room || '—'}</dd>
        </div>
        <div>
          <dt>Joined</dt>
          <dd>{formatDate(doctor.joinedAt)}</dd>
        </div>
        <div>
          <dt>Upcoming appointments</dt>
          <dd>{doctor.upcomingAppointments ?? 0}</dd>
        </div>
      </dl>
    </Card>

    <Card title="Upcoming appointments" subtitle="Next confirmed and scheduled visits">
      {upcoming.loading && upcoming.appointments.length === 0 ? (
        <Skeleton count={5} height={44} />
      ) : upcoming.error ? (
        <ErrorState compact message={upcoming.error.message} onRetry={upcoming.reload} />
      ) : upcoming.appointments.length === 0 ? (
        <EmptyState
          compact
          icon={CalendarX2}
          title="No appointments scheduled"
          description="Upcoming bookings will appear here."
        />
      ) : (
        <ul className={styles.timeline}>
          {upcoming.appointments.map((appointment) => (
            <li key={appointment.id} className={styles.timelineItem}>
              <div className={styles.when}>
                <span className={styles.whenDay}>{formatDate(appointment.date, 'dayMonth')}</span>
                <span className={styles.whenTime}>{formatTime(appointment.date)}</span>
              </div>
              <div className={styles.what}>
                <Link
                  to={buildPath(ROUTES.APPOINTMENT_DETAILS, { id: appointment.id })}
                  className={styles.link}
                >
                  {appointment.patientName}
                </Link>
                <span className="text-muted">
                  {appointment.type} · {appointment.reason}
                </span>
              </div>
              <StatusBadge status={appointment.status} size="sm" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  </div>
);

export default DoctorOverview;
