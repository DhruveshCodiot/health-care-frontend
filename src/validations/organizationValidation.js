import * as Yup from 'yup';
import { FILE_FOLDERS } from '@/constants/files';
import {
  accountPasswordRule,
  confirmPasswordRule,
  emailRule,
  optionalString,
  requiredString,
} from './commonValidation';
import { fileRule } from './fileValidation';
import { clinicSchema } from './tenantValidation';

/** Clinic of the organization: the shared clinic fields plus an optional logo. */
export const orgClinicSchema = clinicSchema.concat(
  Yup.object({ image: fileRule(FILE_FOLDERS.ORG_LOGOS, { label: 'Logo' }) }),
);

/** Organization role: a name and at least one permission. */
export const orgRoleSchema = Yup.object({
  name: requiredString('Role name', 40).min(2, 'Role name must be at least 2 characters'),
  description: optionalString('Description', 160),
  permissions: Yup.array().of(Yup.string()).min(1, 'Give the role at least one permission'),
});

/** Role, extra permissions and clinics: nothing is pre-selected, so each must be chosen. */
const accessFields = {
  image: fileRule(FILE_FOLDERS.USER_AVATARS, { label: 'Photo' }),
  roleId: Yup.string().required('Select a role'),
  extraPermissions: Yup.array().of(Yup.string()),
  allClinics: Yup.boolean(),
  clinicIds: Yup.array()
    .of(Yup.string())
    .when('allClinics', {
      is: true,
      otherwise: (schema) => schema.min(1, 'Select at least one clinic'),
    }),
};

const fullNameRule = () =>
  requiredString('Full name', 120).min(2, 'Full name must be at least 2 characters');

/** Lower-cased name / email parts long enough to matter inside a password. */
const personalTokens = (name = '', email = '') =>
  [...name.toLowerCase().split(/\s+/), email.toLowerCase().split('@')[0]].filter(
    (token) => token.length >= 3,
  );

/** New organization user: profile, access and a temporary password. */
export const orgUserCreateSchema = Yup.object({
  name: fullNameRule(),
  email: emailRule('Work email'),
  credentialType: Yup.string(),
  ...accessFields,
  password: accountPasswordRule('Password').test(
    'no-personal-info',
    "Password can't contain the person's name or email",
    function validatePersonal(value = '') {
      const lowered = value.toLowerCase();
      return !personalTokens(this.parent.name, this.parent.email).some((token) =>
        lowered.includes(token),
      );
    },
  ),
  confirmPassword: confirmPasswordRule('password'),
});

/** Editing a user: name, photo and access (role, extra permissions, clinics) - not the email. */
export const orgUserEditSchema = Yup.object({ name: fullNameRule(), ...accessFields });
