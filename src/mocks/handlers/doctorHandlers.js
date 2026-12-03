import { http } from 'msw';
import { APPOINTMENT_STATUS, DOCTOR_STATUS, GENDER_OPTIONS } from '@/constants/status';
import { createCrudHandlers } from '../crud';
import { db, findById } from '../db';
import {
  apiUrl,
  fail,
  isAuthorized,
  latency,
  notFound,
  ok,
  queryCollection,
  unauthorized,
} from '../utils';

const WEEK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s\-().]{7,20}$/;
const ACTIVE_APPOINTMENT_STATUSES = [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED];

const isSameDay = (iso, date) => new Date(iso).toDateString() === date.toDateString();
const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

const appointmentsFor = (doctorId) =>
  db.appointments.filter((appointment) => appointment.doctorId === doctorId);

/** Live appointment aggregates, recomputed on every read so lists never drift from the source data. */
export const withDoctorStats = (doctor) => {
  const now = new Date();
  const appointments = appointmentsFor(doctor.id);
  return {
    ...doctor,
    appointmentsToday: appointments.filter(
      (appointment) =>
        isSameDay(appointment.date, now) && appointment.status !== APPOINTMENT_STATUS.CANCELLED,
    ).length,
    appointmentsTotal: appointments.length,
    upcomingAppointments: appointments.filter(
      (appointment) =>
        new Date(appointment.date) > now &&
        ACTIVE_APPOINTMENT_STATUSES.includes(appointment.status),
    ).length,
    isDepartmentHead: db.departments.some((department) => department.headDoctorId === doctor.id),
  };
};

const REQUIRED_FIELDS = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['gender', 'Gender'],
  ['specialization', 'Specialization'],
  ['departmentId', 'Department'],
  ['qualification', 'Qualification'],
  ['experience', 'Experience'],
  ['consultationFee', 'Consultation fee'],
  ['status', 'Status'],
];

const validateDoctor = (payload, existing) => {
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

  const email = String(data.email ?? '')
    .trim()
    .toLowerCase();
  if (email && !EMAIL_PATTERN.test(email)) add('email', 'Enter a valid email');
  if (
    email &&
    db.doctors.some((doctor) => doctor.email.toLowerCase() === email && doctor.id !== existing?.id)
  ) {
    add('email', 'A doctor with this email already exists');
  }
  if (data.phone && !PHONE_PATTERN.test(String(data.phone).trim()))
    add('phone', 'Enter a valid phone number');
  if (data.gender && !GENDER_OPTIONS.some((option) => option.value === data.gender))
    add('gender', 'Select a valid gender');
  if (data.departmentId && !findById('departments', data.departmentId))
    add('departmentId', 'Select a valid department');
  if (data.status && !Object.values(DOCTOR_STATUS).includes(data.status))
    add('status', 'Select a valid status');

  const experience = Number(data.experience);
  if (
    !isBlank(data.experience) &&
    (!Number.isInteger(experience) || experience < 0 || experience > 60)
  ) {
    add('experience', 'Experience must be a whole number between 0 and 60');
  }
  const fee = Number(data.consultationFee);
  if (!isBlank(data.consultationFee) && (Number.isNaN(fee) || fee < 0)) {
    add('consultationFee', 'Consultation fee must be a positive amount');
  }

  const schedule = Array.isArray(data.schedule) ? data.schedule : [];
  if (schedule.length === 0) add('schedule', 'Select at least one working day');
  const invalidSlot = schedule.find(
    (slot) =>
      !WEEK_DAYS.includes(slot.day) ||
      !TIME_PATTERN.test(slot.start ?? '') ||
      !TIME_PATTERN.test(slot.end ?? '') ||
      slot.end <= slot.start,
  );
  if (invalidSlot) add('schedule', `Working hours for ${invalidSlot.day ?? 'a day'} are invalid`);

  return errors;
};

const prepareDoctor = (payload, existing) => {
  const firstName = String(payload.firstName ?? '').trim();
  const lastName = String(payload.lastName ?? '').trim();
  const department = findById('departments', payload.departmentId);
  const schedule = (Array.isArray(payload.schedule) ? payload.schedule : [])
    .map(({ day, start, end }) => ({ day, start, end }))
    .sort((a, b) => ((WEEK_DAYS.indexOf(a.day) + 6) % 7) - ((WEEK_DAYS.indexOf(b.day) + 6) % 7));
  const prepared = {
    ...payload,
    firstName,
    lastName,
    name: `Dr. ${firstName} ${lastName}`.trim(),
    email: String(payload.email ?? '')
      .trim()
      .toLowerCase(),
    phone: String(payload.phone ?? '').trim(),
    departmentName: department?.name ?? payload.departmentName ?? '',
    experience: Number(payload.experience),
    consultationFee: Number(payload.consultationFee),
    room: String(payload.room ?? '').trim(),
    bio: String(payload.bio ?? '').trim(),
    schedule,
    rating: existing?.rating ?? null,
    patientsCount: existing?.patientsCount ?? 0,
    avatar: existing?.avatar ?? null,
    joinedAt: existing?.joinedAt ?? new Date().toISOString(),
  };
  // Responses carry the same live aggregates as GET so the UI never shows stale counts.
  return existing
    ? withDoctorStats({ ...prepared, id: existing.id })
    : {
        ...prepared,
        appointmentsToday: 0,
        appointmentsTotal: 0,
        upcomingAppointments: 0,
        isDepartmentHead: false,
      };
};

const toOption = (doctor) => ({
  id: doctor.id,
  name: doctor.name,
  departmentId: doctor.departmentId,
  departmentName: doctor.departmentName,
  specialization: doctor.specialization,
  // Appointments use the room to pre-fill the consultation room.
  room: doctor.room,
});

const LIST_OPTIONS = {
  searchFields: ['name', 'id', 'specialization', 'email'],
  filterFields: ['departmentId', 'status', 'specialization'],
};

/** Next 7 days of availability with booked appointment counts. */
const buildWeek = (doctor) => {
  const appointments = appointmentsFor(doctor.id).filter(
    (appointment) => appointment.status !== APPOINTMENT_STATUS.CANCELLED,
  );
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    const day = WEEK_DAYS[date.getDay()];
    const slot = doctor.schedule.find((entry) => entry.day === day);
    return {
      date: date.toISOString(),
      day,
      available: Boolean(slot) && doctor.status !== DOCTOR_STATUS.ON_LEAVE,
      start: slot?.start ?? null,
      end: slot?.end ?? null,
      appointments: appointments.filter((appointment) => isSameDay(appointment.date, date)).length,
    };
  });
};

const withAuth = (resolver) => async (info) => {
  await latency();
  if (!isAuthorized(info.request)) return unauthorized();
  return resolver(info);
};

export const doctorHandlers = [
  // ---- Sub-resources (declared before the generic `/doctors/:id` routes) ----
  http.get(
    apiUrl('/doctors/:id/schedule'),
    withAuth(({ params }) => {
      const doctor = findById('doctors', params.id);
      if (!doctor) return notFound('Doctor');
      return ok(
        {
          doctorId: doctor.id,
          status: doctor.status,
          schedule: doctor.schedule,
          week: buildWeek(doctor),
        },
        { message: 'Doctor schedule fetched successfully' },
      );
    }),
  ),

  http.get(
    apiUrl('/doctors/:id/appointments'),
    withAuth(({ request, params }) => {
      if (!findById('doctors', params.id)) return notFound('Doctor');
      const { searchParams } = new URL(request.url);
      const { data, meta } = queryCollection(appointmentsFor(params.id), searchParams, {
        searchFields: ['patientName', 'id', 'reason'],
        filterFields: ['status', 'type'],
        dateField: 'date',
        defaultSort: { field: 'date', order: 'desc' },
      });
      return ok(data, { meta, message: 'Doctor appointments fetched successfully' });
    }),
  ),

  http.get(
    apiUrl('/doctors/:id/patients'),
    withAuth(({ request, params }) => {
      if (!findById('doctors', params.id)) return notFound('Doctor');
      const appointments = appointmentsFor(params.id);
      const seenIds = new Set(appointments.map((appointment) => appointment.patientId));
      const now = new Date();
      const patients = db.patients
        .filter((patient) => patient.doctorId === params.id || seenIds.has(patient.id))
        .map((patient) => {
          const past = appointments
            .filter(
              (appointment) =>
                appointment.patientId === patient.id && new Date(appointment.date) <= now,
            )
            .map((appointment) => appointment.date)
            .sort();
          return {
            ...patient,
            isPrimary: patient.doctorId === params.id,
            lastVisitWithDoctor: past[past.length - 1] ?? null,
          };
        });
      const { searchParams } = new URL(request.url);
      const { data, meta } = queryCollection(patients, searchParams, {
        searchFields: ['name', 'id', 'phone'],
        filterFields: ['status', 'gender'],
        defaultSort: { field: 'name', order: 'asc' },
      });
      return ok(data, { meta, message: 'Doctor patients fetched successfully' });
    }),
  ),

  // ---- List / details with live appointment counts (override the generic GETs) ----
  http.get(
    apiUrl('/doctors'),
    withAuth(({ request }) => {
      const { searchParams } = new URL(request.url);
      if (searchParams.get('fields') === 'options') {
        return ok(db.doctors.map(toOption), { message: 'Doctor options fetched' });
      }
      const { data, meta } = queryCollection(
        db.doctors.map(withDoctorStats),
        searchParams,
        LIST_OPTIONS,
      );
      return ok(data, { meta, message: 'Doctor list fetched successfully' });
    }),
  ),

  http.get(
    apiUrl('/doctors/:id'),
    withAuth(({ params }) => {
      const doctor = findById('doctors', params.id);
      return doctor
        ? ok(withDoctorStats(doctor), { message: 'Doctor fetched successfully' })
        : notFound('Doctor');
    }),
  ),

  // Business rule: a department head cannot be removed until a new head is assigned.
  // Returning nothing lets the request fall through to the generic DELETE handler.
  http.delete(apiUrl('/doctors/:id'), ({ request, params }) => {
    if (!isAuthorized(request)) return undefined;
    const doctor = findById('doctors', params.id);
    const department = db.departments.find((item) => item.headDoctorId === params.id);
    if (doctor && department) {
      return fail(
        409,
        `${doctor.name} is the head of ${department.name}. Assign a new department head before deleting this doctor.`,
      );
    }
    return undefined;
  }),

  ...createCrudHandlers('/doctors', db.doctors, {
    entity: 'Doctor',
    idPrefix: 'DR-',
    idBase: 100,
    ...LIST_OPTIONS,
    validate: validateDoctor,
    prepare: prepareDoctor,
    toOption,
  }),
];
