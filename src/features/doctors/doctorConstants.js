import { DOCTOR_STATUS, toStatusOptions } from '@/constants/status';

/** Monday-first week used by schedules and the weekly availability grid. */
export const WEEK_DAYS = Object.freeze([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]);

export const SPECIALIZATIONS = Object.freeze(
  [
    'Anesthesiology',
    'Cardiac Electrophysiology',
    'Cardiology',
    'Critical Care Medicine',
    'Emergency Medicine',
    'Endocrinology',
    'Family Medicine',
    'General Surgery',
    'Internal Medicine',
    'Interventional Cardiology',
    'Laparoscopic Surgery',
    'Neonatology',
    'Neurology',
    'Neurosurgery',
    'Orthopedic Surgery',
    'Pathology',
    'Pediatrics',
    'Radiology',
    'Sports Medicine',
    'Trauma Surgery',
  ].sort(),
);

export const SPECIALIZATION_OPTIONS = Object.freeze(
  SPECIALIZATIONS.map((value) => ({ value, label: value })),
);

export const DOCTOR_STATUS_OPTIONS = Object.freeze(toStatusOptions(DOCTOR_STATUS));

export const DOCTOR_VIEW = Object.freeze({ GRID: 'grid', TABLE: 'table' });

export const DOCTOR_VIEW_STORAGE_KEY = 'doctors.view';

/** 4 x 3 cards per page in the grid; the table uses the same page size for consistency. */
export const DOCTORS_PAGE_SIZE = 12;

export const DOCTOR_SORT_OPTIONS = Object.freeze([
  { value: '', label: 'Recently added' },
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'experience:desc', label: 'Most experienced' },
  { value: 'rating:desc', label: 'Highest rated' },
  { value: 'appointmentsToday:desc', label: 'Busiest today' },
  { value: 'consultationFee:asc', label: 'Lowest fee' },
]);

export const DOCTOR_TABS = Object.freeze({
  OVERVIEW: 'overview',
  SCHEDULE: 'schedule',
  APPOINTMENTS: 'appointments',
  PATIENTS: 'patients',
});

/** Visible window of the weekly schedule timeline (24h clock). */
export const SCHEDULE_WINDOW = Object.freeze({ startHour: 6, endHour: 22 });

export const DEFAULT_WORKING_HOURS = Object.freeze({ start: '09:00', end: '17:00' });

export const DEFAULT_WORKING_DAYS = Object.freeze([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
]);

export const UPCOMING_APPOINTMENTS_LIMIT = 5;
