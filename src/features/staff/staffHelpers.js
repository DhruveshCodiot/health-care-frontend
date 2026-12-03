import { ROLE_LABELS } from '@/constants/roles';
import { STAFF_STATUS, STATUS_META } from '@/constants/status';
import { formatDate, toInputDate } from '@/utils/formatDate';
import { EMPLOYMENT_TYPE, EMPLOYMENT_TYPE_LABELS, SHIFT_META, STAFF_SHIFT } from './staffConstants';

export const getRoleLabel = (role) => ROLE_LABELS[role] ?? role ?? '—';
export const getShiftLabel = (shift) => SHIFT_META[shift]?.label ?? '—';
export const getShiftHours = (shift) => SHIFT_META[shift]?.hours ?? '';
export const getEmploymentLabel = (type) => EMPLOYMENT_TYPE_LABELS[type] ?? '—';

/** API staff member -> Formik values (every field defined so inputs stay controlled). */
export const toStaffFormValues = (member) => ({
  firstName: member?.firstName ?? '',
  lastName: member?.lastName ?? '',
  email: member?.email ?? '',
  phone: member?.phone ?? '',
  role: member?.role ?? '',
  designation: member?.designation ?? '',
  departmentId: member?.departmentId ?? '',
  shift: member?.shift ?? STAFF_SHIFT.MORNING,
  status: member?.status ?? STAFF_STATUS.ACTIVE,
  employmentType: member?.employmentType ?? EMPLOYMENT_TYPE.FULL_TIME,
  joinedAt: member?.joinedAt ? toInputDate(member.joinedAt) : toInputDate(new Date()),
});

/** Formik values -> API payload. */
export const toStaffPayload = (values) => ({
  firstName: values.firstName.trim(),
  lastName: values.lastName.trim(),
  email: values.email.trim(),
  phone: values.phone.trim(),
  role: values.role,
  designation: values.designation.trim(),
  departmentId: values.departmentId,
  shift: values.shift,
  status: values.status,
  employmentType: values.employmentType,
  joinedAt: values.joinedAt,
});

/** Column map for the CSV export (human-readable labels, not raw enum values). */
export const STAFF_CSV_COLUMNS = Object.freeze([
  { key: 'id', header: 'Staff ID' },
  { key: 'name', header: 'Name' },
  { key: 'role', header: 'Role', accessor: (row) => getRoleLabel(row.role) },
  { key: 'designation', header: 'Designation' },
  { key: 'departmentName', header: 'Department' },
  { key: 'email', header: 'Email' },
  { key: 'phone', header: 'Phone' },
  {
    key: 'shift',
    header: 'Shift',
    accessor: (row) => `${getShiftLabel(row.shift)} (${getShiftHours(row.shift)})`,
  },
  {
    key: 'employmentType',
    header: 'Employment type',
    accessor: (row) => getEmploymentLabel(row.employmentType),
  },
  {
    key: 'status',
    header: 'Status',
    accessor: (row) => STATUS_META[row.status]?.label ?? row.status,
  },
  { key: 'joinedAt', header: 'Joined', accessor: (row) => formatDate(row.joinedAt) },
]);

export const buildExportFilename = (date = new Date()) => `staff-directory-${toInputDate(date)}`;
