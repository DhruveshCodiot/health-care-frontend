import { BED_STATUS } from '@/constants/status';
import { toInputDate } from '@/utils/formatDate';

const pad = (value) => String(value).padStart(2, '0');

/** `YYYY-MM-DDTHH:mm` (local time) for `<input type="datetime-local">`. */
export const toInputDateTime = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${toInputDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Local datetime-input value -> ISO string for the API. */
export const toIsoString = (value) => (value ? new Date(value).toISOString() : null);

export const formatLengthOfStay = (days) => {
  if (days === null || days === undefined || Number.isNaN(Number(days))) return '—';
  if (days < 1) return '< 1 day';
  const rounded = Math.round(days * 10) / 10;
  return `${rounded} ${rounded === 1 ? 'day' : 'days'}`;
};

export const toOptions = (items = [], getLabel = (item) => item.name) =>
  items.map((item) => ({ value: item.id, label: getLabel(item) }));

export const patientOptionLabel = (patient) =>
  [patient.name, patient.id, patient.age != null ? `${patient.age}y` : null]
    .filter(Boolean)
    .join(' · ');

/** Doctors of the selected department; falls back to every doctor when the department has none. */
export const doctorsForDepartment = (doctors = [], departmentId) => {
  if (!departmentId) return doctors;
  const inDepartment = doctors.filter((doctor) => doctor.departmentId === departmentId);
  return inDepartment.length ? inDepartment : doctors;
};

export const bedOptionLabel = (bed) =>
  `${bed.number} · ${bed.type}${bed.status === BED_STATUS.RESERVED ? ' (reserved)' : ''}`;

const trimOrNull = (value) => (value?.trim() ? value.trim() : null);

export const buildAdmissionPayload = (values) => ({
  patientId: values.patientId,
  departmentId: values.departmentId,
  doctorId: values.doctorId,
  bedId: values.bedId,
  admissionType: values.admissionType,
  admittedAt: toIsoString(values.admittedAt),
  reason: values.reason.trim(),
  diagnosis: trimOrNull(values.diagnosis),
});

export const buildDischargePayload = (values) => ({
  dischargedAt: toIsoString(values.dischargedAt),
  condition: values.condition,
  summary: values.summary.trim(),
  followUpDate: values.followUpDate || null,
});

export const buildTransferPayload = (values) => ({
  departmentId: values.departmentId,
  bedId: values.bedId,
  doctorId: values.doctorId || null,
  reason: values.reason.trim(),
});

export const patientDemographics = (record) =>
  [
    record.patientAge != null ? `${record.patientAge} yrs` : null,
    record.patientGender ? record.patientGender : null,
  ]
    .filter(Boolean)
    .join(' · ');
