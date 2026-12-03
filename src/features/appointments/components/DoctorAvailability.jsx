import clsx from 'clsx';
import { CalendarCheck, CalendarClock } from 'lucide-react';
import { Spinner } from '@/components/common';
import { useDoctorDaySchedule } from '../appointmentHooks';
import { formatTimeRange, isActiveAppointment } from '../appointmentUtils';
import styles from './AppointmentForm.module.css';

/** Shows the selected doctor's other bookings for the chosen day to help avoid clashes. */
const DoctorAvailability = ({ doctorId, date, excludeId }) => {
  const { bookings, loading, error, enabled } = useDoctorDaySchedule(doctorId, date, excludeId);
  const active = bookings.filter(isActiveAppointment);

  if (!enabled) {
    return (
      <p className={styles.availabilityHint}>Select a doctor and date to see existing bookings.</p>
    );
  }
  if (loading) {
    return (
      <p className={styles.availabilityHint}>
        <Spinner size="sm" label="Checking availability" /> Checking availability…
      </p>
    );
  }
  if (error) return <p className={styles.availabilityHint}>Availability could not be checked.</p>;

  return (
    <div
      className={clsx(styles.availability, active.length === 0 && styles.availabilityFree)}
      aria-live="polite"
    >
      {active.length === 0 ? (
        <>
          <CalendarCheck size={16} aria-hidden="true" />
          <span>No other bookings for this doctor on the selected day.</span>
        </>
      ) : (
        <>
          <CalendarClock size={16} aria-hidden="true" />
          <div>
            <span>Already booked ({active.length}):</span>
            <ul className={styles.slots}>
              {active.map((booking) => (
                <li key={booking.id} className={styles.slot}>
                  {formatTimeRange(booking)}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
};

export default DoctorAvailability;
