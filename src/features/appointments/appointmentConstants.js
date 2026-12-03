import { APPOINTMENT_STATUS, toStatusOptions } from '@/constants/status';

export const APPOINTMENT_TYPES = Object.freeze([
  'Consultation',
  'Follow-up',
  'Check-up',
  'Procedure',
  'Emergency',
  'Teleconsultation',
]);

export const APPOINTMENT_TYPE_OPTIONS = APPOINTMENT_TYPES.map((value) => ({ value, label: value }));

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120].map((minutes) => ({
  value: minutes,
  label: minutes < 60 ? `${minutes} min` : `${minutes / 60} hr${minutes > 60 ? 's' : ''}`,
}));

export const DEFAULT_DURATION = 30;

export const APPOINTMENT_STATUS_OPTIONS = toStatusOptions(APPOINTMENT_STATUS);

/** Appointments that still occupy the doctor's calendar and can change status. */
export const ACTIVE_APPOINTMENT_STATUSES = Object.freeze([
  APPOINTMENT_STATUS.SCHEDULED,
  APPOINTMENT_STATUS.CONFIRMED,
]);

export const APPOINTMENT_VIEWS = Object.freeze({ LIST: 'list', CALENDAR: 'calendar' });

/**
 * Status actions offered on an appointment, in display order.
 * `from` lists the statuses where the action is available (mirrors the API rules).
 */
export const STATUS_ACTIONS = Object.freeze([
  {
    key: 'confirm',
    status: APPOINTMENT_STATUS.CONFIRMED,
    label: 'Confirm',
    variant: 'primary',
    from: [APPOINTMENT_STATUS.SCHEDULED],
  },
  {
    key: 'complete',
    status: APPOINTMENT_STATUS.COMPLETED,
    label: 'Mark Completed',
    variant: 'success',
    from: ACTIVE_APPOINTMENT_STATUSES,
  },
  {
    key: 'no_show',
    status: APPOINTMENT_STATUS.NO_SHOW,
    label: 'Mark No-show',
    variant: 'outline',
    from: ACTIVE_APPOINTMENT_STATUSES,
  },
  {
    key: 'cancel',
    status: APPOINTMENT_STATUS.CANCELLED,
    label: 'Cancel Appointment',
    variant: 'danger',
    from: ACTIVE_APPOINTMENT_STATUSES,
    confirm: {
      title: 'Cancel Appointment?',
      message: 'The time slot will be released. This action cannot be undone.',
      confirmLabel: 'Cancel Appointment',
      cancelLabel: 'Keep Appointment',
    },
  },
]);

export const WEEKDAY_LABELS = Object.freeze(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
