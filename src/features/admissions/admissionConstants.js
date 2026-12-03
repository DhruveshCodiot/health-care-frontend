import { ADMISSION_STATUS, STATUS_META } from '@/constants/status';
import { MESSAGES } from '@/constants/messages';

/** How the patient came to be admitted. */
export const ADMISSION_TYPE = Object.freeze({
  EMERGENCY: 'emergency',
  ELECTIVE: 'elective',
  TRANSFER: 'transfer',
});

export const ADMISSION_TYPE_META = Object.freeze({
  [ADMISSION_TYPE.EMERGENCY]: { label: 'Emergency', variant: 'danger' },
  [ADMISSION_TYPE.ELECTIVE]: { label: 'Elective', variant: 'info' },
  [ADMISSION_TYPE.TRANSFER]: { label: 'Transfer', variant: 'purple' },
});

export const ADMISSION_TYPE_OPTIONS = Object.freeze(
  Object.values(ADMISSION_TYPE).map((value) => ({
    value,
    label: ADMISSION_TYPE_META[value].label,
  })),
);

export const DISCHARGE_CONDITION = Object.freeze({
  IMPROVED: 'improved',
  STABLE: 'stable',
  REFERRED: 'referred',
  AGAINST_ADVICE: 'against_advice',
});

export const DISCHARGE_CONDITION_LABELS = Object.freeze({
  [DISCHARGE_CONDITION.IMPROVED]: 'Improved',
  [DISCHARGE_CONDITION.STABLE]: 'Stable',
  [DISCHARGE_CONDITION.REFERRED]: 'Referred to another facility',
  [DISCHARGE_CONDITION.AGAINST_ADVICE]: 'Left against medical advice',
});

export const DISCHARGE_CONDITION_OPTIONS = Object.freeze(
  Object.values(DISCHARGE_CONDITION).map((value) => ({
    value,
    label: DISCHARGE_CONDITION_LABELS[value],
  })),
);

/** Statuses an admission record can be filtered by (transfers keep the admission active). */
export const ADMISSION_STATUS_OPTIONS = Object.freeze(
  [ADMISSION_STATUS.ADMITTED, ADMISSION_STATUS.DISCHARGED].map((value) => ({
    value,
    label: STATUS_META[value].label,
  })),
);

export const ADMISSION_TABS = Object.freeze({
  ADMISSIONS: 'admissions',
  DISCHARGES: 'discharges',
  TRANSFERS: 'transfers',
});

export const ADMISSION_ENTITY = 'Admission';

export const ADMISSION_MESSAGES = Object.freeze({
  ADMITTED: 'Patient admitted successfully',
  DISCHARGED: 'Patient discharged successfully',
  TRANSFERRED: 'Patient transferred successfully',
  ACTION_FAILED: 'Unable to complete the request',
  LOAD_FAILED: MESSAGES.LOAD_FAILED('admissions'),
  LOOKUPS_FAILED: 'Unable to load patients, doctors and departments',
  BEDS_FAILED: 'Unable to load available beds',
  NO_BEDS: 'No beds are free in this department',
});
