import * as Yup from 'yup';
import { BLOOD_GROUP_OPTIONS, GENDER_OPTIONS, PATIENT_STATUS } from '@/constants/status';
import {
  PATTERNS,
  nameRule,
  optionalEmailRule,
  optionalPhoneRule,
  optionalString,
  pastDateRule,
  phoneRule,
  requiredSelect,
} from './commonValidation';

const MAX_TAGS = 20;

const tagList = (label) =>
  Yup.array()
    .of(
      Yup.string()
        .trim()
        .max(60, `Each ${label.toLowerCase()} entry must be at most 60 characters`),
    )
    .max(MAX_TAGS, `Add at most ${MAX_TAGS} ${label.toLowerCase()}`);

/** Create / edit patient form. */
export const patientSchema = Yup.object({
  firstName: nameRule('First name'),
  lastName: nameRule('Last name'),
  gender: requiredSelect('Gender').oneOf(
    GENDER_OPTIONS.map((option) => option.value),
    'Select a valid gender',
  ),
  dateOfBirth: pastDateRule('Date of birth').min(
    new Date('1900-01-01'),
    'Enter a realistic date of birth',
  ),
  status: requiredSelect('Status').oneOf(Object.values(PATIENT_STATUS), 'Select a valid status'),

  phone: phoneRule('Phone'),
  email: optionalEmailRule(),

  address: Yup.object({
    street: optionalString('Street address', 120),
    city: optionalString('City', 60),
    state: optionalString('State', 40),
    postalCode: Yup.string().trim().matches(PATTERNS.POSTAL_CODE, {
      message: 'Enter a valid postal code',
      excludeEmptyString: true,
    }),
  }),

  emergencyContact: Yup.object({
    name: optionalString('Contact name', 80),
    relation: optionalString('Relationship', 40),
    phone: optionalPhoneRule().when('name', {
      is: (name) => Boolean(name?.trim()),
      then: (rule) => rule.required('Contact phone is required'),
    }),
  }),

  bloodGroup: Yup.string().oneOf(
    ['', ...BLOOD_GROUP_OPTIONS.map((option) => option.value)],
    'Select a valid blood group',
  ),
  allergies: tagList('Allergies'),
  conditions: tagList('Conditions'),
  insuranceProvider: optionalString('Insurance provider', 80),
  insuranceNumber: optionalString('Policy number', 40),

  departmentId: requiredSelect('Department'),
  doctorId: requiredSelect('Assigned doctor'),
});
