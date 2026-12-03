import * as Yup from 'yup';
import { ADMISSION_TYPE, DISCHARGE_CONDITION } from '@/features/admissions/admissionConstants';
import { optionalString, requiredSelect, requiredString } from './commonValidation';

/** Small allowance for clock drift between the browser and the server. */
const FUTURE_TOLERANCE_MS = 60 * 60 * 1000;

const isNotInFuture = (value) =>
  !value || new Date(value).getTime() <= Date.now() + FUTURE_TOLERANCE_MS;

const dateTimeRule = (label) =>
  Yup.string()
    .required(`${label} is required`)
    .test(
      'valid-date',
      `Enter a valid ${label.toLowerCase()}`,
      (value) => !value || !Number.isNaN(new Date(value).getTime()),
    )
    .test('not-future', `${label} cannot be in the future`, isNotInFuture);

const clinicalFields = {
  patientId: requiredSelect('Patient'),
  doctorId: requiredSelect('Attending doctor'),
  admissionType: Yup.string()
    .oneOf(Object.values(ADMISSION_TYPE), 'Select a valid admission type')
    .required('Admission type is required'),
  admittedAt: dateTimeRule('Admission date'),
  reason: requiredString('Reason for admission', 300).min(
    3,
    'Reason for admission must be at least 3 characters',
  ),
  diagnosis: optionalString('Provisional diagnosis', 300),
};

/** New admission (department + bed chosen in the form). */
export const admissionSchema = Yup.object({
  ...clinicalFields,
  departmentId: requiredSelect('Department'),
  bedId: requiredSelect('Bed'),
});

/** Assigning a patient from the bed map - the bed (and its department) is already fixed. */
export const bedAssignmentSchema = Yup.object(clinicalFields);

/** Discharge must happen after admission and cannot be future-dated. */
export const createDischargeSchema = (admittedAt) =>
  Yup.object({
    dischargedAt: dateTimeRule('Discharge date').test(
      'after-admission',
      'Discharge date cannot be before the admission date',
      (value) =>
        !value || !admittedAt || new Date(value).getTime() >= new Date(admittedAt).getTime(),
    ),
    condition: Yup.string()
      .oneOf(Object.values(DISCHARGE_CONDITION), 'Select a valid condition')
      .required('Condition at discharge is required'),
    summary: requiredString('Discharge summary', 2000).min(
      10,
      'Discharge summary must be at least 10 characters',
    ),
    followUpDate: Yup.string().test(
      'after-discharge',
      'Follow-up must be after the discharge date',
      function validateFollowUp(value) {
        const { dischargedAt } = this.parent;
        return !value || !dischargedAt || value >= String(dischargedAt).slice(0, 10);
      },
    ),
  });

export const transferSchema = Yup.object({
  departmentId: requiredSelect('Target department'),
  bedId: requiredSelect('Target bed'),
  doctorId: Yup.string(),
  reason: requiredString('Reason for transfer', 300).min(
    3,
    'Reason for transfer must be at least 3 characters',
  ),
});
