import * as Yup from 'yup';
import {
  BODY_GENDERS,
  BODY_PART_CODES,
  BODY_VIEWS,
  MAX_PAIN_AREAS,
  PAIN_DURATION_OPTIONS,
  PAIN_SEVERITY_OPTIONS,
  PAIN_TYPE_OPTIONS,
} from '@/components/appointment/BodyPainSelector/bodyParts.config';
import {
  futureOrTodayRule,
  integerRange,
  optionalString,
  requiredDate,
  requiredSelect,
  requiredString,
} from './commonValidation';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** `YYYY-MM-DD` + `HH:mm` (local) -> Date, or null when incomplete. */
const combineDateTime = (date, time) => {
  if (!date || !time) return null;
  const value = new Date(`${date}T${time}`);
  return Number.isNaN(value.getTime()) ? null : value;
};

/**
 * Appointment form schema.
 * New bookings must be in the future; existing appointments may keep a past date
 * (e.g. correcting notes after the visit).
 *
 * @param {{ isEdit?: boolean }} [options]
 */
export const createAppointmentSchema = ({ isEdit = false } = {}) =>
  Yup.object({
    patientId: requiredSelect('Patient'),
    departmentId: requiredSelect('Department'),
    doctorId: requiredSelect('Doctor'),
    date: isEdit ? requiredDate('Date') : futureOrTodayRule('Date'),
    time: Yup.string()
      .required('Time is required')
      .matches(TIME_PATTERN, 'Enter a valid time')
      .test('future-time', 'Choose a time later than now', function validateFuture(time) {
        if (isEdit) return true;
        const start = combineDateTime(toDateInput(this.parent.date), time);
        return !start || start.getTime() > Date.now();
      }),
    duration: integerRange('Duration', 5, 240),
    type: requiredSelect('Appointment type'),
    room: optionalString('Room', 20),
    reason: requiredString('Reason for visit', 200).min(
      3,
      'Reason for visit must be at least 3 characters',
    ),
    notes: optionalString('Notes', 1000),
    ...painFields,
  });

const optionValues = (options) => ['', ...options.map((option) => option.value)];

/** Body map and pain details (all optional - not every visit involves pain). */
const painFields = {
  bodyGender: Yup.string().oneOf(['', ...Object.values(BODY_GENDERS)], 'Choose male or female'),
  painAreas: Yup.array()
    .of(
      Yup.object({
        code: Yup.string().oneOf(BODY_PART_CODES, 'Unknown body area').required(),
        view: Yup.string().oneOf(Object.values(BODY_VIEWS)).required(),
      }),
    )
    .max(MAX_PAIN_AREAS, `Select at most ${MAX_PAIN_AREAS} areas`)
    .test(
      'unique-areas',
      'Each area can only be selected once',
      (areas = []) => new Set(areas.map((area) => area.code)).size === areas.length,
    ),
  painDescription: optionalString('Pain description', 1000),
  painSeverity: Yup.string().oneOf(optionValues(PAIN_SEVERITY_OPTIONS), 'Select a severity'),
  painDuration: Yup.string().oneOf(optionValues(PAIN_DURATION_OPTIONS), 'Select a duration'),
  painType: Yup.string().oneOf(optionValues(PAIN_TYPE_OPTIONS), 'Select a pain type'),
};

/** Yup casts `date` to a Date; convert back to the local `YYYY-MM-DD` form value. */
function toDateInput(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  const pad = (n) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export const appointmentSchema = createAppointmentSchema();
