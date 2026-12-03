import { ROLES, ROLE_LABELS } from '@/constants/roles';
import { STAFF_STATUS, toStatusOptions } from '@/constants/status';

/** Non-physician roles managed in the staff directory (doctors have their own module). */
export const STAFF_ROLES = Object.freeze([
  ROLES.NURSE,
  ROLES.LAB_TECHNICIAN,
  ROLES.RECEPTIONIST,
  ROLES.PHARMACIST,
  ROLES.ACCOUNTANT,
  ROLES.ADMIN,
]);

export const STAFF_ROLE_OPTIONS = Object.freeze(
  STAFF_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] })),
);

export const STAFF_SHIFT = Object.freeze({
  MORNING: 'morning',
  EVENING: 'evening',
  NIGHT: 'night',
});

/** Shift windows in 24h clock hours. Night wraps past midnight. */
export const SHIFT_META = Object.freeze({
  [STAFF_SHIFT.MORNING]: { label: 'Morning', hours: '07:00 – 15:00', start: 7, end: 15 },
  [STAFF_SHIFT.EVENING]: { label: 'Evening', hours: '15:00 – 23:00', start: 15, end: 23 },
  [STAFF_SHIFT.NIGHT]: { label: 'Night', hours: '23:00 – 07:00', start: 23, end: 7 },
});

export const SHIFT_OPTIONS = Object.freeze(
  Object.values(STAFF_SHIFT).map((value) => ({ value, label: SHIFT_META[value].label })),
);

export const EMPLOYMENT_TYPE = Object.freeze({
  FULL_TIME: 'full_time',
  PART_TIME: 'part_time',
  CONTRACT: 'contract',
});

export const EMPLOYMENT_TYPE_LABELS = Object.freeze({
  [EMPLOYMENT_TYPE.FULL_TIME]: 'Full-time',
  [EMPLOYMENT_TYPE.PART_TIME]: 'Part-time',
  [EMPLOYMENT_TYPE.CONTRACT]: 'Contract',
});

export const EMPLOYMENT_TYPE_OPTIONS = Object.freeze(
  Object.values(EMPLOYMENT_TYPE).map((value) => ({ value, label: EMPLOYMENT_TYPE_LABELS[value] })),
);

export const STAFF_STATUS_OPTIONS = Object.freeze(toStatusOptions(STAFF_STATUS));

/** Which shift is on duty at a given hour (0-23). */
export const getShiftForHour = (hour) => {
  if (hour >= SHIFT_META[STAFF_SHIFT.MORNING].start && hour < SHIFT_META[STAFF_SHIFT.MORNING].end) {
    return STAFF_SHIFT.MORNING;
  }
  if (hour >= SHIFT_META[STAFF_SHIFT.EVENING].start && hour < SHIFT_META[STAFF_SHIFT.EVENING].end) {
    return STAFF_SHIFT.EVENING;
  }
  return STAFF_SHIFT.NIGHT;
};
