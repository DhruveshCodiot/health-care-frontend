import * as Yup from 'yup';
import { isUsCountry, US_STATE_CODES, MAX_CLINIC_LIMIT } from '@/features/tenants/tenantConstants';
import { workspaceFormatError } from '@/features/tenants/tenantHelpers';
import { phoneProblem } from '@/utils/phone';
import {
  accountPasswordRule,
  confirmPasswordRule,
  emailRule,
  requiredString,
} from './commonValidation';

/** Lower-cased name / email parts long enough to matter inside a password. */
const personalTokens = (name = '', email = '') =>
  [...name.toLowerCase().split(/\s+/), email.toLowerCase().split('@')[0]].filter(
    (token) => token.length >= 3,
  );

/** Clinic site fields (first clinic and "add clinic"). */
const clinicFields = {
  clinicName: requiredString('Clinic name', 120).min(
    2,
    'Clinic name must be at least 2 characters',
  ),
  // checked against its country, as the API does (US/Canada 10 digits, India mobile, …)
  clinicPhone: Yup.string()
    .trim()
    .test('phone-country', 'Enter a valid phone number', function check(value) {
      const problem = phoneProblem(this.parent.clinicPhoneCountryId, value);
      return problem ? this.createError({ message: problem }) : true;
    }),
  clinicPhoneCountryId: Yup.number().nullable(),
  clinicAddress: requiredString('Street address', 200),
  clinicCity: requiredString('City', 80),
  clinicCountryId: Yup.number().typeError('Select a country').required('Select a country'),
  // US: the API's state codes and ZIP code; elsewhere: the country's state list, a postal code
  clinicState: Yup.string().when('clinicCountryId', {
    is: isUsCountry,
    then: (schema) => schema.oneOf(US_STATE_CODES, 'Select a state').required('Select a state'),
    otherwise: (schema) =>
      schema
        .max(20, 'State code must be at most 20 characters')
        .required('Select a state or region'),
  }),
  clinicPostalCode: Yup.string()
    .trim()
    .when('clinicCountryId', {
      is: isUsCountry,
      then: (schema) =>
        schema
          .matches(/^\d{5}(-\d{4})?$/, 'Enter a ZIP code like 97204 or 97204-1234')
          .required('ZIP code is required'),
      // the API takes any postal code of 1-16 characters outside the US
      otherwise: (schema) =>
        schema
          .max(16, 'Postal code must be at most 16 characters')
          .required('Postal code is required'),
    }),
};

export const clinicSchema = Yup.object(clinicFields);

/** How many clinics the tenant may have (never below the clinics it already has). */
export const clinicLimitRule = (minimum = 1) =>
  Yup.number()
    .typeError('Enter a number')
    .integer('Use a whole number')
    .min(
      minimum,
      minimum > 1 ? `The tenant already has ${minimum} clinics` : 'Allow at least 1 clinic',
    )
    .max(MAX_CLINIC_LIMIT, `At most ${MAX_CLINIC_LIMIT} clinics`)
    .required('Clinic limit is required');

/**
 * New tenant: organization + unique workspace, its first administrator account and its first
 * clinic. Workspace uniqueness is confirmed by the API (live check + on submit).
 */
export const tenantSchema = Yup.object({
  organizationName: requiredString('Organization name', 120).min(
    2,
    'Organization name must be at least 2 characters',
  ),
  workspace: Yup.string()
    .trim()
    .test('workspace-format', function validateWorkspace(value) {
      const message = workspaceFormatError(value ?? '');
      return message ? this.createError({ message }) : true;
    }),

  clinicLimit: clinicLimitRule(),

  adminName: requiredString('Admin name', 80).min(2, 'Admin name must be at least 2 characters'),
  adminEmail: emailRule('Work email'),
  adminPassword: accountPasswordRule('Password').test(
    'no-personal-info',
    "Password can't contain the admin's name or email",
    function validatePersonal(value = '') {
      const lowered = value.toLowerCase();
      return !personalTokens(this.parent.adminName, this.parent.adminEmail).some((token) =>
        lowered.includes(token),
      );
    },
  ),
  confirmPassword: confirmPasswordRule('adminPassword'),

  ...clinicFields,
});
