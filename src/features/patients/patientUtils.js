import { PATIENT_STATUS } from '@/constants/status';
import { formatDate, toInputDate } from '@/utils/formatDate';
import { humanize } from '@/utils/helpers';

/** Blank create-form values. Every field is controlled, so nothing may be `undefined`. */
export const EMPTY_PATIENT_VALUES = Object.freeze({
  firstName: '',
  lastName: '',
  gender: '',
  dateOfBirth: '',
  status: PATIENT_STATUS.OUTPATIENT,
  phone: '',
  email: '',
  address: { street: '', city: '', state: '', postalCode: '' },
  emergencyContact: { name: '', relation: '', phone: '' },
  bloodGroup: '',
  allergies: [],
  conditions: [],
  insuranceProvider: '',
  insuranceNumber: '',
  departmentId: '',
  doctorId: '',
});

/** API patient -> Formik values. */
export const toPatientFormValues = (patient) => {
  if (!patient) return EMPTY_PATIENT_VALUES;
  return {
    firstName: patient.firstName ?? '',
    lastName: patient.lastName ?? '',
    gender: patient.gender ?? '',
    dateOfBirth: toInputDate(patient.dateOfBirth),
    status: patient.status ?? PATIENT_STATUS.OUTPATIENT,
    phone: patient.phone ?? '',
    email: patient.email ?? '',
    address: { ...EMPTY_PATIENT_VALUES.address, ...patient.address },
    emergencyContact: { ...EMPTY_PATIENT_VALUES.emergencyContact, ...patient.emergencyContact },
    bloodGroup: patient.bloodGroup ?? '',
    allergies: patient.allergies ?? [],
    conditions: patient.conditions ?? [],
    insuranceProvider: patient.insuranceProvider ?? '',
    insuranceNumber: patient.insuranceNumber ?? '',
    departmentId: patient.departmentId ?? '',
    doctorId: patient.doctorId ?? '',
  };
};

const trimObject = (object) =>
  Object.fromEntries(
    Object.entries(object).map(([key, value]) => [
      key,
      typeof value === 'string' ? value.trim() : value,
    ]),
  );

/** Formik values -> API payload. */
export const toPatientPayload = (values) => ({
  ...trimObject(values),
  email: values.email.trim().toLowerCase(),
  address: trimObject(values.address),
  emergencyContact: trimObject(values.emergencyContact),
  allergies: values.allergies.map((item) => item.trim()).filter(Boolean),
  conditions: values.conditions.map((item) => item.trim()).filter(Boolean),
});

export const formatGender = (gender) => (gender ? humanize(gender) : '—');

export const formatAge = (age) => (age === null || age === undefined ? '—' : `${age} yrs`);

/** One-line postal address. */
export const formatAddress = (address) => {
  if (!address) return '—';
  const line = [
    address.street,
    address.city,
    [address.state, address.postalCode].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ');
  return line || '—';
};

export const formatFileSize = (bytes) => {
  const value = Number(bytes);
  if (!Number.isFinite(value)) return '—';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
};

/** Columns for CSV export (also used for bulk export of selected rows). */
export const PATIENT_CSV_COLUMNS = [
  { key: 'id', header: 'Patient ID' },
  { key: 'name', header: 'Name' },
  { key: 'age', header: 'Age' },
  { key: 'gender', header: 'Gender', accessor: (row) => formatGender(row.gender) },
  { key: 'dateOfBirth', header: 'Date of Birth', accessor: (row) => formatDate(row.dateOfBirth) },
  { key: 'bloodGroup', header: 'Blood Group' },
  { key: 'phone', header: 'Phone' },
  { key: 'email', header: 'Email' },
  { key: 'doctorName', header: 'Doctor' },
  { key: 'departmentName', header: 'Department' },
  { key: 'status', header: 'Status', accessor: (row) => humanize(row.status) },
  { key: 'address', header: 'Address', accessor: (row) => formatAddress(row.address) },
  { key: 'insuranceProvider', header: 'Insurance' },
  { key: 'createdAt', header: 'Registered', accessor: (row) => formatDate(row.createdAt) },
];

export const patientCsvFilename = () => `patients-${toInputDate(new Date())}`;
