import { http } from 'msw';
import {
  BODY_GENDERS,
  BODY_VIEWS,
  MAX_PAIN_AREAS,
  PAIN_DURATION_OPTIONS,
  PAIN_SEVERITY_OPTIONS,
  PAIN_TYPE_OPTIONS,
  isBodyPartCode,
  sortPainAreas,
  toPainArea,
} from '@/components/appointment/BodyPainSelector/bodyParts.config';
import { APPOINTMENT_STATUS, STATUS_META } from '@/constants/status';
import { formatTime } from '@/utils/formatDate';
import { sortBy } from '@/utils/helpers';
import { createCrudHandlers } from '../crud';
import { db, findById } from '../db';
import {
  apiUrl,
  fail,
  isAuthorized,
  latency,
  notFound,
  ok,
  unauthorized,
  validationError,
} from '../utils';

const MINUTE_MS = 60 * 1000;

/** Statuses that free the doctor's slot and can no longer change. */
const INACTIVE_STATUSES = [APPOINTMENT_STATUS.CANCELLED, APPOINTMENT_STATUS.NO_SHOW];
const TERMINAL_STATUSES = [APPOINTMENT_STATUS.COMPLETED, ...INACTIVE_STATUSES];

/** Allowed status transitions (server-side source of truth). */
const TRANSITIONS = {
  [APPOINTMENT_STATUS.SCHEDULED]: [
    APPOINTMENT_STATUS.CONFIRMED,
    APPOINTMENT_STATUS.COMPLETED,
    APPOINTMENT_STATUS.CANCELLED,
    APPOINTMENT_STATUS.NO_SHOW,
  ],
  [APPOINTMENT_STATUS.CONFIRMED]: [
    APPOINTMENT_STATUS.SCHEDULED,
    APPOINTMENT_STATUS.COMPLETED,
    APPOINTMENT_STATUS.CANCELLED,
    APPOINTMENT_STATUS.NO_SHOW,
  ],
};

const REQUIRED_FIELDS = [
  ['patientId', 'Patient'],
  ['doctorId', 'Doctor'],
  ['date', 'Date'],
  ['duration', 'Duration'],
  ['type', 'Appointment type'],
  ['reason', 'Reason for visit'],
];

const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

const PAIN_CHOICES = {
  painSeverity: ['Pain severity', PAIN_SEVERITY_OPTIONS],
  painDuration: ['Pain duration', PAIN_DURATION_OPTIONS],
  painType: ['Pain type', PAIN_TYPE_OPTIONS],
};

/** Server-side checks for the body map: known codes, no duplicates, valid views, a cap. */
const validatePain = (data) => {
  const errors = [];
  const { painAreas } = data;
  if (painAreas !== undefined && painAreas !== null) {
    if (!Array.isArray(painAreas)) {
      errors.push({ field: 'painAreas', message: 'Pain areas must be a list' });
    } else {
      const codes = painAreas.map((area) => area?.code);
      const unknown = codes.filter((code) => !isBodyPartCode(code));
      if (unknown.length) {
        errors.push({ field: 'painAreas', message: `Unknown body area: ${unknown.join(', ')}` });
      }
      if (new Set(codes).size !== codes.length) {
        errors.push({ field: 'painAreas', message: 'Each body area can only be selected once' });
      }
      if (painAreas.some((area) => !Object.values(BODY_VIEWS).includes(area?.view))) {
        errors.push({ field: 'painAreas', message: 'Body view must be front or back' });
      }
      if (painAreas.length > MAX_PAIN_AREAS) {
        errors.push({
          field: 'painAreas',
          message: `Select at most ${MAX_PAIN_AREAS} body areas`,
        });
      }
    }
  }
  if (!isBlank(data.bodyGender) && !Object.values(BODY_GENDERS).includes(data.bodyGender)) {
    errors.push({ field: 'bodyGender', message: 'Body figure must be male or female' });
  }
  Object.entries(PAIN_CHOICES).forEach(([field, [label, options]]) => {
    if (!isBlank(data[field]) && !options.some((option) => option.value === data[field])) {
      errors.push({ field, message: `Select a valid ${label.toLowerCase()}` });
    }
  });
  if (String(data.painDescription ?? '').length > 1000) {
    errors.push({ field: 'painDescription', message: 'Pain description is too long' });
  }
  return errors;
};

const validateAppointment = (payload, existing) => {
  const data = existing ? { ...existing, ...payload } : payload;
  const errors = REQUIRED_FIELDS.filter(([field]) => isBlank(data[field])).map(
    ([field, label]) => ({
      field,
      message: `${label} is required`,
    }),
  );
  if (!isBlank(data.patientId) && !findById('patients', data.patientId)) {
    errors.push({ field: 'patientId', message: 'Selected patient does not exist' });
  }
  if (!isBlank(data.doctorId) && !findById('doctors', data.doctorId)) {
    errors.push({ field: 'doctorId', message: 'Selected doctor does not exist' });
  }
  if (!isBlank(data.date) && Number.isNaN(new Date(data.date).getTime())) {
    errors.push({ field: 'date', message: 'Enter a valid date' });
  }
  const duration = Number(data.duration);
  if (!isBlank(data.duration) && (!Number.isFinite(duration) || duration < 5 || duration > 240)) {
    errors.push({ field: 'duration', message: 'Duration must be between 5 and 240 minutes' });
  }
  if (data.status && !Object.values(APPOINTMENT_STATUS).includes(data.status)) {
    errors.push({ field: 'status', message: 'Select a valid status' });
  }
  return [...errors, ...validatePain(data)];
};

const prepareAppointment = (payload, existing) => {
  const patient = findById('patients', payload.patientId);
  const doctor = findById('doctors', payload.doctorId);
  const department = findById('departments', doctor?.departmentId ?? payload.departmentId);
  return {
    ...payload,
    patientName: patient?.name ?? payload.patientName ?? null,
    patientPhone: patient?.phone ?? payload.patientPhone ?? null,
    doctorName: doctor?.name ?? payload.doctorName ?? null,
    departmentId: department?.id ?? payload.departmentId ?? null,
    departmentName: department?.name ?? payload.departmentName ?? null,
    date: new Date(payload.date).toISOString(),
    duration: Number(payload.duration),
    room: payload.room?.trim() || doctor?.room || '',
    reason: payload.reason?.trim() ?? '',
    notes: payload.notes?.trim() ?? '',
    status: payload.status || existing?.status || APPOINTMENT_STATUS.SCHEDULED,
    ...preparePain(payload, existing),
  };
};

/**
 * Pain map as stored: name / side derived on the server from the code (the client can't set
 * them), head-to-toe order, and no figure recorded when there are no areas.
 */
const preparePain = (payload, existing) => {
  const source = payload.painAreas !== undefined ? payload : (existing ?? {});
  const painAreas = sortPainAreas(
    (source.painAreas ?? []).map((area) => toPainArea({ code: area.code, view: area.view })),
  );
  const pick = (field) => (payload[field] !== undefined ? payload[field] : existing?.[field]);
  return {
    painAreas,
    bodyGender: painAreas.length ? pick('bodyGender') || BODY_GENDERS.MALE : null,
    painDescription: String(pick('painDescription') ?? '').trim(),
    painSeverity: pick('painSeverity') || '',
    painDuration: pick('painDuration') || '',
    painType: pick('painType') || '',
  };
};

/** The doctor's existing active appointment overlapping the requested slot, if any. */
const findConflict = ({ id, doctorId, date, duration }) => {
  const start = new Date(date).getTime();
  if (!doctorId || Number.isNaN(start)) return null;
  const end = start + (Number(duration) || 30) * MINUTE_MS;
  return db.appointments.find((appointment) => {
    if (appointment.id === id || appointment.doctorId !== doctorId) return false;
    if (INACTIVE_STATUSES.includes(appointment.status)) return false;
    const otherStart = new Date(appointment.date).getTime();
    const otherEnd = otherStart + appointment.duration * MINUTE_MS;
    return start < otherEnd && otherStart < end;
  });
};

/**
 * Double-booking guard. Returns 409 with a field error, or nothing so the request
 * falls through to the generic CRUD handler.
 */
const conflictGuard = async ({ request, params }) => {
  if (!isAuthorized(request)) return undefined;
  const existing = params.id ? findById('appointments', params.id) : null;
  if (params.id && !existing) return undefined;
  const payload = await request.clone().json();
  const merged = { ...existing, ...payload };
  if (TERMINAL_STATUSES.includes(merged.status)) return undefined;
  const conflict = findConflict({ ...merged, id: existing?.id });
  if (!conflict) return undefined;
  await latency();
  const from = formatTime(conflict.date);
  const until = formatTime(
    new Date(new Date(conflict.date).getTime() + conflict.duration * MINUTE_MS),
  );
  const message = `${conflict.doctorName} is already booked from ${from} to ${until}. Choose another time.`;
  return fail(409, 'This time slot is no longer available', [{ field: 'time', message }]);
};

export const appointmentHandlers = [
  // `/calendar` must be registered before the generic GET `/:id`.
  http.get(apiUrl('/appointments/calendar'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    if (!from || !to) {
      return validationError([{ field: 'from', message: 'A date range (from, to) is required' }]);
    }
    const search = searchParams.get('search')?.trim().toLowerCase();
    let result = db.appointments.filter((item) => {
      const day = item.date.slice(0, 10);
      return day >= from && day <= to;
    });
    ['status', 'doctorId', 'departmentId', 'patientId'].forEach((field) => {
      const value = searchParams.get(field);
      if (value) result = result.filter((item) => String(item[field]) === value);
    });
    if (search) {
      result = result.filter((item) =>
        [item.patientName, item.doctorName, item.id, item.reason].some((value) =>
          String(value ?? '')
            .toLowerCase()
            .includes(search),
        ),
      );
    }
    const data = sortBy(result, 'date', 'asc');
    return ok(data, {
      message: 'Calendar fetched successfully',
      meta: { total: data.length, from, to },
    });
  }),

  http.patch(apiUrl('/appointments/:id/status'), async ({ request, params }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const index = db.appointments.findIndex((item) => item.id === params.id);
    if (index < 0) return notFound('Appointment');
    const { status } = await request.json();
    if (!Object.values(APPOINTMENT_STATUS).includes(status)) {
      return validationError([{ field: 'status', message: 'Select a valid status' }]);
    }
    const current = db.appointments[index];
    if (current.status !== status && !TRANSITIONS[current.status]?.includes(status)) {
      const label = STATUS_META[current.status]?.label.toLowerCase() ?? current.status;
      return fail(409, `This appointment is already ${label} and can no longer be changed.`);
    }
    const updated = { ...current, status, updatedAt: new Date().toISOString() };
    db.appointments[index] = updated;
    return ok(updated, {
      message: `Appointment marked as ${STATUS_META[status].label.toLowerCase()}`,
    });
  }),

  http.post(apiUrl('/appointments'), conflictGuard),
  http.put(apiUrl('/appointments/:id'), conflictGuard),
  http.patch(apiUrl('/appointments/:id'), conflictGuard),

  ...createCrudHandlers('/appointments', db.appointments, {
    entity: 'Appointment',
    idPrefix: 'AP-',
    idBase: 5000,
    searchFields: ['patientName', 'doctorName', 'id', 'reason', 'patientPhone'],
    filterFields: ['status', 'doctorId', 'departmentId', 'patientId', 'type'],
    dateField: 'date',
    defaultSort: { field: 'date', order: 'desc' },
    validate: validateAppointment,
    prepare: prepareAppointment,
  }),
];
