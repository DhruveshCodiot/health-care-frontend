import * as Yup from 'yup';
import { STAFF_STATUS } from '@/constants/status';
import { EMPLOYMENT_TYPE, STAFF_ROLES, STAFF_SHIFT } from '@/features/staff/staffConstants';
import {
  emailRule,
  nameRule,
  optionalString,
  pastDateRule,
  phoneRule,
  requiredSelect,
} from './commonValidation';

export const staffSchema = Yup.object({
  firstName: nameRule('First name'),
  lastName: nameRule('Last name'),
  email: emailRule(),
  phone: phoneRule(),
  role: requiredSelect('Role').oneOf(STAFF_ROLES, 'Select a valid role'),
  designation: optionalString('Designation', 80),
  departmentId: requiredSelect('Department'),
  shift: requiredSelect('Shift').oneOf(Object.values(STAFF_SHIFT), 'Select a valid shift'),
  status: requiredSelect('Status').oneOf(Object.values(STAFF_STATUS), 'Select a valid status'),
  employmentType: requiredSelect('Employment type').oneOf(
    Object.values(EMPLOYMENT_TYPE),
    'Select a valid employment type',
  ),
  joinedAt: pastDateRule('Joining date'),
});
