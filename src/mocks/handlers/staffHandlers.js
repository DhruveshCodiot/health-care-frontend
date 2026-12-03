import { http } from 'msw';
import { STAFF_STATUS } from '@/constants/status';
import {
  EMPLOYMENT_TYPE,
  STAFF_ROLES,
  STAFF_SHIFT,
  getShiftForHour,
} from '@/features/staff/staffConstants';
import { createCrudHandlers } from '../crud';
import { db, findById } from '../db';
// Registers db.staff.
import '../data/staff';
import { apiUrl, isAuthorized, latency, ok, unauthorized } from '../utils';

// Staff is owned by this module; attach it to the shared db so other handlers can read it.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s\-().]{7,20}$/;

const REQUIRED_FIELDS = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['role', 'Role'],
  ['departmentId', 'Department'],
  ['shift', 'Shift'],
  ['status', 'Status'],
  ['employmentType', 'Employment type'],
  ['joinedAt', 'Joining date'],
];

const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

const validateStaff = (payload, existing) => {
  const data = existing ? { ...existing, ...payload } : payload;
  const errors = REQUIRED_FIELDS.filter(([field]) => isBlank(data[field])).map(
    ([field, label]) => ({
      field,
      message: `${label} is required`,
    }),
  );
  const failedFields = new Set(errors.map((error) => error.field));
  const add = (field, message) => {
    if (!failedFields.has(field)) errors.push({ field, message });
  };

  if (data.email && !EMAIL_PATTERN.test(String(data.email).trim()))
    add('email', 'Enter a valid email');
  const email = String(data.email ?? '')
    .trim()
    .toLowerCase();
  if (
    email &&
    db.staff.some((member) => member.email.toLowerCase() === email && member.id !== existing?.id)
  ) {
    add('email', 'A staff member with this email already exists');
  }
  if (data.phone && !PHONE_PATTERN.test(String(data.phone).trim()))
    add('phone', 'Enter a valid phone number');
  if (data.role && !STAFF_ROLES.includes(data.role)) add('role', 'Select a valid role');
  if (data.departmentId && !findById('departments', data.departmentId))
    add('departmentId', 'Select a valid department');
  if (data.shift && !Object.values(STAFF_SHIFT).includes(data.shift))
    add('shift', 'Select a valid shift');
  if (data.status && !Object.values(STAFF_STATUS).includes(data.status))
    add('status', 'Select a valid status');
  if (data.employmentType && !Object.values(EMPLOYMENT_TYPE).includes(data.employmentType)) {
    add('employmentType', 'Select a valid employment type');
  }
  if (data.joinedAt && new Date(data.joinedAt) > new Date())
    add('joinedAt', 'Joining date cannot be in the future');
  return errors;
};

const prepareStaff = (payload) => {
  const firstName = String(payload.firstName ?? '').trim();
  const lastName = String(payload.lastName ?? '').trim();
  const department = findById('departments', payload.departmentId);
  return {
    ...payload,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`.trim(),
    email: String(payload.email ?? '')
      .trim()
      .toLowerCase(),
    phone: String(payload.phone ?? '').trim(),
    designation: String(payload.designation ?? '').trim(),
    departmentName: department?.name ?? payload.departmentName ?? '',
    joinedAt: String(payload.joinedAt ?? '').slice(0, 10),
  };
};

const buildStaffStats = () => {
  const currentShift = getShiftForHour(new Date().getHours());
  const members = db.staff;
  const active = members.filter((member) => member.status === STAFF_STATUS.ACTIVE);
  return {
    total: members.length,
    active: active.length,
    onDuty: active.filter((member) => member.shift === currentShift).length,
    onLeave: members.filter((member) => member.status === STAFF_STATUS.ON_LEAVE).length,
    departments: new Set(members.map((member) => member.departmentId)).size,
    currentShift,
  };
};

export const staffHandlers = [
  // Specific routes first: MSW resolves the first matching handler.
  http.get(apiUrl('/staff/stats'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    return ok(buildStaffStats(), { message: 'Staff statistics fetched successfully' });
  }),

  ...createCrudHandlers('/staff', db.staff, {
    entity: 'Staff member',
    idPrefix: 'ST-',
    idBase: 1000,
    searchFields: ['name', 'id', 'email', 'phone', 'designation'],
    filterFields: ['role', 'departmentId', 'shift', 'status', 'employmentType'],
    defaultSort: { field: 'name', order: 'asc' },
    validate: validateStaff,
    prepare: prepareStaff,
    toOption: (member) => ({
      id: member.id,
      name: member.name,
      role: member.role,
      departmentId: member.departmentId,
    }),
  }),
];
