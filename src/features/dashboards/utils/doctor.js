import { BedDouble, CalendarCheck, CircleCheck, FlaskConical } from 'lucide-react';
import { APP_CONFIG } from '@/config/app.config';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { formatDate } from '@/utils/formatDate';

const MINUTE_MS = 60 * 1000;

/** "Good morning" before 12:00, "Good afternoon" before 17:00, otherwise "Good evening". */
export const getGreeting = (date = new Date()) => {
  const hour = new Date(date).getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const longDateFormatter = new Intl.DateTimeFormat(APP_CONFIG.locale, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

/** e.g. "Friday, July 17, 2026" */
export const formatLongDate = (date = new Date()) => longDateFormatter.format(new Date(date));

/** "Good morning, Dr. Smith" (falls back to "Doctor dashboard" while loading). */
export const buildDoctorGreeting = (doctor, now = new Date()) =>
  doctor ? `${getGreeting(now)}, Dr. ${doctor.lastName}` : 'Doctor Dashboard';

/** "Friday, July 17, 2026 · Cardiology · Interventional Cardiology" */
export const buildDoctorSubtitle = (doctor, now = new Date()) =>
  [formatLongDate(now), doctor?.departmentName, doctor?.specialization].filter(Boolean).join(' · ');

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** KPI cards for the doctor dashboard. */
export const buildDoctorKpis = (stats = {}) => [
  {
    key: 'patients',
    title: 'My patients',
    value: stats.myPatients ?? 0,
    description: stats.criticalPatients
      ? `${stats.criticalPatients} critical on the ward`
      : 'Inpatients under your care',
    icon: BedDouble,
    tone: stats.criticalPatients ? 'danger' : 'primary',
  },
  {
    key: 'appointments',
    title: 'Appointments today',
    value: stats.appointmentsToday ?? 0,
    description: `${stats.appointmentsRemaining ?? 0} still to see`,
    icon: CalendarCheck,
    tone: 'info',
  },
  {
    key: 'labs',
    title: 'Pending lab reviews',
    value: stats.pendingLabReviews ?? 0,
    description: stats.criticalLabReviews
      ? `${stats.criticalLabReviews} critical result${stats.criticalLabReviews === 1 ? '' : 's'}`
      : 'Resulted in the last 7 days',
    icon: FlaskConical,
    tone: stats.criticalLabReviews ? 'danger' : 'warning',
  },
  {
    key: 'completed',
    title: 'Completed today',
    value: stats.completedToday ?? 0,
    description: `Consultations · ${plural(stats.dischargesToday ?? 0, 'discharge')}`,
    icon: CircleCheck,
    tone: 'success',
  },
];

/** Ward acuity presentation (always label + colour). */
export const ACUITY_META = Object.freeze({
  critical: { label: 'Critical', variant: 'danger' },
  observation: { label: 'Observation', variant: 'warning' },
  stable: { label: 'Stable', variant: 'success' },
});

export const LAB_SEVERITY_META = Object.freeze({
  critical: { label: 'Critical', variant: 'danger', tone: 'danger' },
  abnormal: { label: 'Abnormal', variant: 'warning', tone: 'warning' },
  normal: { label: 'Normal', variant: 'success', tone: 'success' },
});

/** "Potassium 6.4 mmol/L" */
export const formatLabHeadline = (headline) =>
  headline
    ? [headline.name, headline.value, headline.unit].filter((part) => part !== '').join(' ')
    : '';

const CLOSED_STATUSES = [
  APPOINTMENT_STATUS.COMPLETED,
  APPOINTMENT_STATUS.CANCELLED,
  APPOINTMENT_STATUS.NO_SHOW,
];

/**
 * Annotate today's schedule with its position relative to `now`:
 * `current` (in its time slot), `next` (first open visit after now), `past` or `upcoming`.
 */
export const annotateSchedule = (schedule = [], now = Date.now()) => {
  const time = new Date(now).getTime();
  let nextAssigned = false;
  return schedule.map((item) => {
    const start = new Date(item.date).getTime();
    const end = start + (item.duration ?? 30) * MINUTE_MS;
    const open = !CLOSED_STATUSES.includes(item.status);
    let position = start > time ? 'upcoming' : 'past';
    if (open && start <= time && end > time) position = 'current';
    else if (open && start > time && !nextAssigned) {
      position = 'next';
      nextAssigned = true;
    }
    return { ...item, position };
  });
};

export const SCHEDULE_POSITION_LABEL = Object.freeze({
  current: 'Now',
  next: 'Up next',
});

export const WEEKLY_SERIES = [
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'completed', label: 'Completed' },
];

export const formatWeekday = (iso) => formatDate(iso, 'weekday');

/** Doctor select options from the payload, falling back to the doctor being viewed. */
export const getDoctorOptions = (data) =>
  data?.doctorOptions?.length
    ? data.doctorOptions
    : data?.doctor
      ? [{ value: data.doctor.id, label: data.doctor.name }]
      : [];
