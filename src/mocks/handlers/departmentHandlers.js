import { http } from 'msw';
import { APPOINTMENT_STATUS, BED_STATUS, DOCTOR_STATUS, PATIENT_STATUS } from '@/constants/status';
import { percentage, sortBy } from '@/utils/helpers';
import { createCrudHandlers } from '../crud';
import { db, findById, withDepartmentStats } from '../db';
import { createRandom } from '../random';
import {
  apiUrl,
  isAuthorized,
  latency,
  notFound,
  ok,
  queryCollection,
  unauthorized,
} from '../utils';
import { withDoctorStats } from './doctorHandlers';

const INPATIENT_STATUSES = [
  PATIENT_STATUS.ADMITTED,
  PATIENT_STATUS.CRITICAL,
  PATIENT_STATUS.UNDER_OBSERVATION,
];
const isToday = (iso) => new Date(iso).toDateString() === new Date().toDateString();
const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

/** Department enriched with live counts from beds, doctors, patients, staff and appointments. */
const resolveDepartment = (department) => {
  const stats = withDepartmentStats(department);
  const head = findById('doctors', department.headDoctorId);
  const departmentAppointments = db.appointments.filter(
    (item) => item.departmentId === department.id,
  );
  return {
    ...stats,
    headDoctorName: head?.name ?? null,
    headDoctorSpecialization: head?.specialization ?? null,
    occupancyRate: percentage(stats.occupiedBeds, stats.totalBeds, 1),
    staffCount: db.staff
      ? db.staff.filter((member) => member.departmentId === department.id).length
      : department.staffCount,
    appointmentsToday: departmentAppointments.filter(
      (item) => isToday(item.date) && item.status !== APPOINTMENT_STATUS.CANCELLED,
    ).length,
  };
};

const countBy = (items, field, keys) => {
  const counts = items.reduce((acc, item) => {
    acc[item[field]] = (acc[item[field]] ?? 0) + 1;
    return acc;
  }, {});
  const orderedKeys = keys ?? Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  return orderedKeys.map((key) => ({ key, count: counts[key] ?? 0 }));
};

/** Deterministic 12-month history scaled to department size (seeded per department + month). */
const buildMonthlyActivity = (department) => {
  const departmentNumber = Number(department.id.replace(/\D/g, '')) || 1;
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (11 - index), 15, 12);
    const rnd = createRandom(
      departmentNumber * 10007 + month.getFullYear() * 12 + month.getMonth(),
    );
    const seasonal =
      1 + 0.12 * Math.sin(((month.getMonth() + departmentNumber) / 12) * Math.PI * 2);
    const admissions =
      department.totalBeds > 0
        ? Math.round(department.totalBeds * 2.4 * seasonal + rnd.int(-6, 6))
        : 0;
    return {
      month: month.toISOString(),
      admissions,
      discharges: department.totalBeds > 0 ? Math.max(0, admissions + rnd.int(-8, 5)) : 0,
      outpatientVisits: Math.round(
        (department.totalBeds > 0 ? 140 : 420) * seasonal + rnd.int(-25, 25),
      ),
    };
  });
};

const buildDepartmentStats = (department) => {
  const resolved = resolveDepartment(department);
  const beds = db.beds.filter((bed) => bed.departmentId === department.id);
  const doctors = db.doctors.filter((doctor) => doctor.departmentId === department.id);
  const patients = db.patients.filter((patient) => patient.departmentId === department.id);
  const appointments = db.appointments.filter((item) => item.departmentId === department.id);
  const now = new Date();

  return {
    departmentId: department.id,
    summary: {
      totalBeds: resolved.totalBeds,
      occupiedBeds: resolved.occupiedBeds,
      availableBeds: resolved.availableBeds,
      occupancyRate: resolved.occupancyRate,
      doctorsCount: doctors.length,
      doctorsAvailable: doctors.filter((doctor) => doctor.status === DOCTOR_STATUS.AVAILABLE)
        .length,
      patientsCount: patients.length,
      inpatients: patients.filter((patient) => INPATIENT_STATUSES.includes(patient.status)).length,
      criticalPatients: patients.filter((patient) => patient.status === PATIENT_STATUS.CRITICAL)
        .length,
      staffCount: resolved.staffCount,
      appointmentsToday: resolved.appointmentsToday,
      upcomingAppointments: appointments.filter(
        (item) =>
          new Date(item.date) > now &&
          [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED].includes(item.status),
      ).length,
    },
    monthlyActivity: buildMonthlyActivity(department),
    bedStatus: countBy(beds, 'status', Object.values(BED_STATUS)).map(({ key, count }) => ({
      status: key,
      count,
    })),
    appointmentsByType: countBy(appointments, 'type').map(({ key, count }) => ({
      type: key,
      count,
    })),
    appointmentsByStatus: countBy(appointments, 'status', Object.values(APPOINTMENT_STATUS)).map(
      ({ key, count }) => ({ status: key, count }),
    ),
    patientsByStatus: countBy(patients, 'status', Object.values(PATIENT_STATUS)).map(
      ({ key, count }) => ({
        status: key,
        count,
      }),
    ),
  };
};

const validateDepartment = (payload, existing) => {
  const data = existing ? { ...existing, ...payload } : payload;
  const errors = [];
  if (isBlank(data.name)) errors.push({ field: 'name', message: 'Name is required' });
  if (isBlank(data.code)) errors.push({ field: 'code', message: 'Code is required' });
  const code = String(data.code ?? '')
    .trim()
    .toUpperCase();
  if (code && db.departments.some((item) => item.code === code && item.id !== existing?.id)) {
    errors.push({ field: 'code', message: 'A department with this code already exists' });
  }
  if (data.headDoctorId && !findById('doctors', data.headDoctorId)) {
    errors.push({ field: 'headDoctorId', message: 'Select a valid doctor' });
  }
  return errors;
};

const prepareDepartment = (payload) => ({
  ...payload,
  name: String(payload.name ?? '').trim(),
  code: String(payload.code ?? '')
    .trim()
    .toUpperCase(),
  headDoctorName: findById('doctors', payload.headDoctorId)?.name ?? null,
  totalBeds: Number(payload.totalBeds) || 0,
  status: payload.status ?? 'active',
});

const withAuth = (resolver) => async (info) => {
  await latency();
  if (!isAuthorized(info.request)) return unauthorized();
  return resolver(info);
};

const withDepartment = (resolver) =>
  withAuth((info) => {
    const department = findById('departments', info.params.id);
    if (!department) return notFound('Department');
    return resolver({ ...info, department });
  });

export const departmentHandlers = [
  // ---- Sub-resources (before `/departments/:id`) ----
  http.get(
    apiUrl('/departments/:id/stats'),
    withDepartment(({ department }) =>
      ok(buildDepartmentStats(department), {
        message: 'Department statistics fetched successfully',
      }),
    ),
  ),

  http.get(
    apiUrl('/departments/:id/doctors'),
    withDepartment(({ department }) => {
      const doctors = db.doctors
        .filter((doctor) => doctor.departmentId === department.id)
        .map(withDoctorStats)
        // Department head first, then alphabetical.
        .sort(
          (a, b) =>
            Number(b.id === department.headDoctorId) - Number(a.id === department.headDoctorId) ||
            a.name.localeCompare(b.name),
        );
      return ok(doctors, { message: 'Department doctors fetched successfully' });
    }),
  ),

  http.get(
    apiUrl('/departments/:id/beds'),
    withDepartment(({ department }) => {
      const beds = sortBy(
        db.beds.filter((bed) => bed.departmentId === department.id),
        'number',
      );
      return ok(beds, { message: 'Department beds fetched successfully' });
    }),
  ),

  http.get(
    apiUrl('/departments/:id/patients'),
    withDepartment(({ request, department }) => {
      const { searchParams } = new URL(request.url);
      const { data, meta } = queryCollection(
        db.patients.filter((patient) => patient.departmentId === department.id),
        searchParams,
        {
          searchFields: ['name', 'id', 'phone', 'doctorName'],
          filterFields: ['status', 'doctorId', 'gender'],
          defaultSort: { field: 'name', order: 'asc' },
        },
      );
      return ok(data, { meta, message: 'Department patients fetched successfully' });
    }),
  ),

  // ---- List / details with live statistics (override the generic GETs) ----
  http.get(
    apiUrl('/departments'),
    withAuth(({ request }) => {
      const { searchParams } = new URL(request.url);
      if (searchParams.get('fields') === 'options') {
        return ok(
          db.departments.map((item) => ({ id: item.id, name: item.name })),
          {
            message: 'Department options fetched',
          },
        );
      }
      const { data, meta } = queryCollection(db.departments.map(resolveDepartment), searchParams, {
        searchFields: ['name', 'code', 'headDoctorName'],
        filterFields: ['status'],
      });
      return ok(data, { meta, message: 'Department list fetched successfully' });
    }),
  ),

  http.get(
    apiUrl('/departments/:id'),
    withDepartment(({ department }) =>
      ok(resolveDepartment(department), { message: 'Department fetched successfully' }),
    ),
  ),

  ...createCrudHandlers('/departments', db.departments, {
    entity: 'Department',
    idPrefix: 'DEP-',
    idBase: 0,
    searchFields: ['name', 'code'],
    filterFields: ['status'],
    validate: validateDepartment,
    prepare: prepareDepartment,
    toOption: (department) => ({ id: department.id, name: department.name }),
  }),
];
