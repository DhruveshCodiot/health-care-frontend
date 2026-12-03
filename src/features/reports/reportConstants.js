import { BedDouble, Building2, CalendarCheck, DollarSign, FlaskConical, Users } from 'lucide-react';

export const REPORT_TYPE = Object.freeze({
  PATIENT_CENSUS: 'patient-census',
  ADMISSIONS: 'admissions',
  REVENUE: 'revenue',
  DEPARTMENT_PERFORMANCE: 'department-performance',
  APPOINTMENTS: 'appointments',
  LAB_TURNAROUND: 'lab-turnaround',
});

/** Report catalog shown as cards. Order is the display order. */
export const REPORT_CATALOG = Object.freeze([
  {
    type: REPORT_TYPE.PATIENT_CENSUS,
    title: 'Patient census',
    description: 'Daily inpatient census, bed occupancy and patient status mix.',
    icon: BedDouble,
    tone: 'primary',
  },
  {
    type: REPORT_TYPE.ADMISSIONS,
    title: 'Admissions & discharges',
    description: 'Patient flow, average length of stay and readmissions by department.',
    icon: Users,
    tone: 'accent',
  },
  {
    type: REPORT_TYPE.REVENUE,
    title: 'Revenue',
    description: 'Billed vs collected revenue, receivables and collection rate.',
    icon: DollarSign,
    tone: 'success',
  },
  {
    type: REPORT_TYPE.DEPARTMENT_PERFORMANCE,
    title: 'Department performance',
    description: 'Scorecard of volume, occupancy, completion rate and revenue per department.',
    icon: Building2,
    tone: 'purple',
  },
  {
    type: REPORT_TYPE.APPOINTMENTS,
    title: 'Appointment analytics',
    description: 'Appointment volume, cancellations and no-shows by visit type.',
    icon: CalendarCheck,
    tone: 'info',
  },
  {
    type: REPORT_TYPE.LAB_TURNAROUND,
    title: 'Lab turnaround',
    description: 'Turnaround time against targets for routine and STAT tests.',
    icon: FlaskConical,
    tone: 'warning',
  },
]);

export const DEFAULT_REPORT_TYPE = REPORT_TYPE.PATIENT_CENSUS;

export const CUSTOM_RANGE = 'custom';

/** Quick ranges ending today. `days` is inclusive of today. */
export const RANGE_PRESETS = Object.freeze([
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
  { value: '1y', label: 'Last 12 months', days: 365 },
]);

export const DEFAULT_RANGE_PRESET = '30d';
export const MAX_RANGE_DAYS = 366;

export const REPORT_PARAMS = Object.freeze({ TYPE: 'type', FROM: 'from', TO: 'to' });

export const REPORT_MESSAGES = Object.freeze({
  EXPORTED: 'Report exported',
});
