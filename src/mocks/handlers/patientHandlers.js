import { http } from 'msw';
import { APPOINTMENT_STATUS, PATIENT_STATUS } from '@/constants/status';
import { calculateAge } from '@/utils/formatDate';
import { sortBy } from '@/utils/helpers';
import { createCrudHandlers } from '../crud';
import { db, findById } from '../db';
import { getPatientRecords } from '../data/patientRecords';
import { apiUrl, isAuthorized, latency, notFound, ok, unauthorized } from '../utils';

const REQUIRED_FIELDS = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['gender', 'Gender'],
  ['dateOfBirth', 'Date of birth'],
  ['phone', 'Phone'],
  ['departmentId', 'Department'],
  ['doctorId', 'Assigned doctor'],
];

const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

const toList = (value) => {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === 'string')
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  return [];
};

const validatePatient = (payload, existing) => {
  const data = existing ? { ...existing, ...payload } : payload;
  const errors = REQUIRED_FIELDS.filter(([field]) => isBlank(data[field])).map(
    ([field, label]) => ({
      field,
      message: `${label} is required`,
    }),
  );

  if (data.status && !Object.values(PATIENT_STATUS).includes(data.status)) {
    errors.push({ field: 'status', message: 'Select a valid status' });
  }
  if (!isBlank(data.doctorId) && !findById('doctors', data.doctorId)) {
    errors.push({ field: 'doctorId', message: 'Selected doctor does not exist' });
  }
  if (!isBlank(data.departmentId) && !findById('departments', data.departmentId)) {
    errors.push({ field: 'departmentId', message: 'Selected department does not exist' });
  }
  if (!isBlank(data.dateOfBirth) && new Date(data.dateOfBirth) > new Date()) {
    errors.push({ field: 'dateOfBirth', message: 'Date of birth cannot be in the future' });
  }

  const email = data.email?.trim().toLowerCase();
  if (email) {
    const duplicate = db.patients.some(
      (patient) => patient.email?.toLowerCase() === email && patient.id !== existing?.id,
    );
    if (duplicate)
      errors.push({ field: 'email', message: 'A patient with this email already exists' });
  }
  return errors;
};

const preparePatient = (payload, existing) => {
  const doctor = findById('doctors', payload.doctorId);
  const department = findById('departments', payload.departmentId ?? doctor?.departmentId);
  const firstName = payload.firstName?.trim() ?? '';
  const lastName = payload.lastName?.trim() ?? '';
  const status = payload.status || PATIENT_STATUS.OUTPATIENT;
  const isInpatient = [
    PATIENT_STATUS.ADMITTED,
    PATIENT_STATUS.CRITICAL,
    PATIENT_STATUS.UNDER_OBSERVATION,
  ].includes(status);

  return {
    ...payload,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`.trim(),
    email: payload.email?.trim() ?? '',
    age: calculateAge(payload.dateOfBirth),
    status,
    doctorName: doctor?.name ?? null,
    departmentId: department?.id ?? payload.departmentId ?? null,
    departmentName: department?.name ?? null,
    allergies: toList(payload.allergies),
    conditions: toList(payload.conditions),
    admittedAt: isInpatient ? (existing?.admittedAt ?? new Date().toISOString()) : null,
    lastVisit: existing?.lastVisit ?? new Date().toISOString(),
  };
};

/** Resolve the patient for a sub-resource request, or produce the error response. */
const withPatient = (handler) => async (info) => {
  await latency();
  if (!isAuthorized(info.request)) return unauthorized();
  const patient = findById('patients', info.params.id);
  if (!patient) return notFound('Patient');
  return handler(patient, info);
};

const subResourceHandlers = [
  http.get(
    apiUrl('/patients/:id/history'),
    withPatient((patient) => {
      const { history, medications, vitals } = getPatientRecords(patient, db.doctors);
      return ok(
        {
          bloodGroup: patient.bloodGroup,
          allergies: patient.allergies ?? [],
          conditions: patient.conditions ?? [],
          vitals,
          medications,
          records: history,
        },
        { message: 'Medical history fetched successfully' },
      );
    }),
  ),

  http.get(
    apiUrl('/patients/:id/appointments'),
    withPatient((patient) => {
      const appointments = sortBy(
        db.appointments.filter((appointment) => appointment.patientId === patient.id),
        'date',
        'desc',
      );
      const now = new Date().toISOString();
      return ok(appointments, {
        message: 'Patient appointments fetched successfully',
        meta: {
          total: appointments.length,
          upcoming: appointments.filter((item) => item.date >= now).length,
          completed: appointments.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED)
            .length,
        },
      });
    }),
  ),

  http.get(
    apiUrl('/patients/:id/billing'),
    withPatient((patient) => {
      const invoices = sortBy(
        db.invoices.filter((invoice) => invoice.patientId === patient.id),
        'issuedAt',
        'desc',
      );
      const sum = (field) =>
        invoices.reduce((total, invoice) => total + (Number(invoice[field]) || 0), 0);
      return ok(invoices, {
        message: 'Patient billing fetched successfully',
        meta: {
          total: invoices.length,
          totalBilled: sum('total'),
          totalPaid: sum('paid'),
          outstanding: sum('balance'),
        },
      });
    }),
  ),

  http.get(
    apiUrl('/patients/:id/documents'),
    withPatient((patient) => {
      const { documents } = getPatientRecords(patient, db.doctors);
      return ok(documents, {
        message: 'Patient documents fetched successfully',
        meta: { total: documents.length },
      });
    }),
  ),
];

export const patientHandlers = [
  // Specific sub-resources first: MSW uses the first matching handler.
  ...subResourceHandlers,
  ...createCrudHandlers('/patients', db.patients, {
    entity: 'Patient',
    idPrefix: 'PT-',
    idBase: 1000,
    searchFields: ['name', 'id', 'phone', 'email'],
    filterFields: ['status', 'gender', 'departmentId', 'doctorId'],
    defaultSort: { field: 'id', order: 'desc' },
    validate: validatePatient,
    prepare: preparePatient,
    toOption: (patient) => ({ id: patient.id, name: patient.name, phone: patient.phone }),
  }),
];
