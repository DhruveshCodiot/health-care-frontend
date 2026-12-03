import * as Yup from 'yup';
import { DOCTOR_STATUS, GENDER_OPTIONS } from '@/constants/status';
import {
  emailRule,
  integerRange,
  nameRule,
  optionalString,
  phoneRule,
  positiveNumber,
  requiredSelect,
  requiredString,
} from './commonValidation';

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const scheduleDaySchema = Yup.object({
  day: Yup.string().required(),
  enabled: Yup.boolean(),
  start: Yup.string().when('enabled', {
    is: true,
    then: (schema) =>
      schema.required('Start time is required').matches(TIME_PATTERN, 'Enter a valid time'),
    otherwise: (schema) => schema.notRequired(),
  }),
  end: Yup.string().when('enabled', {
    is: true,
    then: (schema) =>
      schema
        .required('End time is required')
        .matches(TIME_PATTERN, 'Enter a valid time')
        .test('after-start', 'End time must be after start time', function isAfterStart(value) {
          const { start } = this.parent;
          return !start || !value || value > start;
        }),
    otherwise: (schema) => schema.notRequired(),
  }),
});

export const doctorSchema = Yup.object({
  firstName: nameRule('First name'),
  lastName: nameRule('Last name'),
  email: emailRule(),
  phone: phoneRule(),
  gender: requiredSelect('Gender').oneOf(
    GENDER_OPTIONS.map((option) => option.value),
    'Select a valid gender',
  ),
  specialization: requiredSelect('Specialization'),
  departmentId: requiredSelect('Department'),
  qualification: requiredString('Qualification', 100),
  experience: integerRange('Experience', 0, 60),
  consultationFee: positiveNumber('Consultation fee').max(
    10000,
    'Consultation fee must be at most 10,000',
  ),
  status: requiredSelect('Status').oneOf(Object.values(DOCTOR_STATUS), 'Select a valid status'),
  room: optionalString('Room', 20),
  schedule: Yup.array()
    .of(scheduleDaySchema)
    .test('has-working-day', 'Select at least one working day', (days) =>
      (days ?? []).some((day) => day.enabled),
    ),
  bio: optionalString('Bio', 1000),
});
