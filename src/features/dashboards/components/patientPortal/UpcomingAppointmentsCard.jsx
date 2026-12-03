import { CalendarClock, CalendarX } from 'lucide-react';
import { StatusBadge } from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { formatDate, formatTime } from '@/utils/formatDate';
import styles from './PatientPortal.module.css';

/**
 * Patient's next visits. Reschedule / Cancel are patient actions, so the preview only explains
 * them through `onPreviewAction`.
 * @param {{ appointments: object[], onPreviewAction: (action: string) => void }} props
 */
const UpcomingAppointmentsCard = ({ appointments = [], onPreviewAction }) => (
  <Card title="Upcoming Appointments" subtitle={`${appointments.length} booked`}>
    {appointments.length === 0 ? (
      <EmptyState
        compact
        icon={CalendarClock}
        title="No upcoming appointments"
        description="Book a visit from the portal when you need one."
      />
    ) : (
      <ul className={styles.appointments} aria-label="Upcoming appointments">
        {appointments.map((appointment) => (
          <li key={appointment.id} className={styles.appointment}>
            <div className={styles.dateBlock} aria-hidden="true">
              <span className={styles.dateMonth}>{formatDate(appointment.date, 'weekday')}</span>
              <span className={styles.dateDay}>{new Date(appointment.date).getDate()}</span>
            </div>
            <div className={styles.appointmentBody}>
              <div className={styles.appointmentHeading}>
                <span className={styles.strong}>{appointment.doctorName}</span>
                <StatusBadge status={appointment.status} size="sm" />
              </div>
              <span className={styles.muted}>
                {appointment.departmentName} · {appointment.type}
              </span>
              <span className={styles.muted}>
                <time dateTime={appointment.date}>
                  {formatDate(appointment.date)} at {formatTime(appointment.date)}
                </time>{' '}
                · Room {appointment.room}
              </span>
              <div className={styles.appointmentActions}>
                <Button
                  size="sm"
                  variant="outline"
                  icon={CalendarClock}
                  onClick={() => onPreviewAction('Reschedule')}
                  aria-label={`Reschedule appointment with ${appointment.doctorName}`}
                >
                  Reschedule
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={CalendarX}
                  onClick={() => onPreviewAction('Cancel')}
                  aria-label={`Cancel appointment with ${appointment.doctorName}`}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

export default UpcomingAppointmentsCard;
