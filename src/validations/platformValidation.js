import * as Yup from 'yup';
import {
  accountPasswordRule,
  confirmPasswordRule,
  emailRule,
  optionalString,
  requiredString,
} from './commonValidation';
import { FILE_FOLDERS } from '@/constants/files';
import { fileRule } from './fileValidation';
import { phoneProblem } from '@/utils/phone';

const STATUSES = ['active', 'inactive'];

/** Platform role: name, description, status and at least one permission. */
export const platformRoleSchema = Yup.object({
  name: requiredString('Role name', 40).min(2, 'Role name must be at least 2 characters'),
  description: optionalString('Description', 160),
  status: Yup.string().oneOf(STATUSES, 'Select a status').required('Status is required'),
  permissions: Yup.array().of(Yup.string()).min(1, 'Give the role at least one permission'),
});

const staffFields = {
  name: requiredString('Full name', 120).min(2, 'Full name must be at least 2 characters'),
  email: emailRule('Work email'),
  phone: Yup.string()
    .trim()
    .test('phone-country', 'Enter a valid phone number', function check(value) {
      const problem = phoneProblem(this.parent.phoneCountryId, value);
      return problem ? this.createError({ message: problem }) : true;
    }),
  phoneCountryId: Yup.number().nullable(),
  title: optionalString('Job title', 60),
  roleId: Yup.string().required('Select a role'),
  extraPermissions: Yup.array().of(Yup.string()),
  image: fileRule(FILE_FOLDERS.USER_AVATARS, { label: 'Photo' }),
};

/** Lower-cased name / email parts long enough to matter inside a password. */
const personalTokens = (name = '', email = '') =>
  [...name.toLowerCase().split(/\s+/), email.toLowerCase().split('@')[0]].filter(
    (token) => token.length >= 3,
  );

/** New platform staff member: profile, role, status and a temporary password. */
export const platformStaffCreateSchema = Yup.object({
  ...staffFields,
  status: Yup.string().oneOf(STATUSES, 'Select a status').required('Status is required'),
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

/** Editing a staff member (status has its own action; passwords are theirs to change). */
export const platformStaffEditSchema = Yup.object(staffFields);
