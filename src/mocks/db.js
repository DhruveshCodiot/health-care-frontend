import { createRandom, daysFromNow } from './random';
import { appointments, departments, doctors, invoices, patients } from './data/people';
import { WARDS } from './data/departments';
import { users } from './data/users';

/**
 * In-memory database shared by every mock handler. Collections are plain mutable arrays,
 * so a patient created in one screen appears everywhere until the page is reloaded.
 *
 * Feature handlers may add their own collections (e.g. `db.medicines`) at module load.
 */
const rnd = createRandom(7);

// ---------- Beds (owned here because dashboard, departments and beds module all use them) ----------
const INPATIENT_STATUSES = ['admitted', 'critical', 'under_observation'];

/**
 * Every occupied bed gets its own patient. Existing inpatients are used first; when they
 * run out, outpatients are admitted so bed occupancy and the inpatient census always agree.
 */
const inpatientQueue = [
  ...patients.filter((p) => INPATIENT_STATUSES.includes(p.status)),
  ...patients.filter((p) => !INPATIENT_STATUSES.includes(p.status)),
];
let inpatientCursor = 0;

const takeInpatient = () => {
  const patient = inpatientQueue[inpatientCursor++];
  if (!patient) return null;
  if (!INPATIENT_STATUSES.includes(patient.status)) {
    patient.status = 'admitted';
    patient.admittedAt = daysFromNow(-rnd.int(1, 10), rnd.int(0, 23));
  }
  return patient;
};

const beds = departments
  .filter((department) => department.totalBeds > 0)
  .flatMap((department) =>
    Array.from({ length: department.totalBeds }, (_, index) => {
      let status = rnd.weighted([
        ['occupied', 7.2],
        ['available', 2],
        ['reserved', 0.4],
        ['cleaning', 0.3],
        ['maintenance', 0.15],
      ]);
      const ward = WARDS.find((w) => w.departmentId === department.id);
      const patient = status === 'occupied' ? takeInpatient() : null;
      if (status === 'occupied' && !patient) status = 'available';
      const room = `${department.code}-${100 + Math.floor(index / 2) + 1}`;
      return {
        id: `BED-${department.code}-${String(index + 1).padStart(3, '0')}`,
        number: `${room}${index % 2 === 0 ? 'A' : 'B'}`,
        room,
        ward: ward?.name ?? department.name,
        wardKey: ward?.key ?? department.code.toLowerCase(),
        departmentId: department.id,
        departmentName: department.name,
        type:
          department.code === 'ICU'
            ? 'ICU'
            : rnd.weighted([
                ['General', 6],
                ['Semi-private', 2],
                ['Private', 1.5],
              ]),
        dailyRate: department.code === 'ICU' ? 1800 : rnd.pick([280, 420, 650]),
        status,
        patientId: patient?.id ?? null,
        patientName: patient?.name ?? null,
        occupiedSince: patient ? (patient.admittedAt ?? daysFromNow(-rnd.int(1, 9))) : null,
        lastCleanedAt: daysFromNow(-rnd.float(0, 2, 2)),
      };
    }),
  );

// Inpatients left without a bed (more inpatients than occupied beds) become outpatients.
patients
  .filter(
    (p) => INPATIENT_STATUSES.includes(p.status) && !beds.some((bed) => bed.patientId === p.id),
  )
  .forEach((p) => {
    p.status = 'outpatient';
    p.admittedAt = null;
  });

// ---------- Notifications ----------
const notifications = [
  {
    id: 'NT-1',
    type: 'lab',
    title: 'Lab results ready',
    message: 'CBC panel for Olivia Brown is available.',
    createdAt: daysFromNow(-0.01),
    read: false,
  },
  {
    id: 'NT-2',
    type: 'admission',
    title: 'New admission',
    message: 'James Wilson admitted to Cardiology (CAR-112A).',
    createdAt: daysFromNow(-0.04),
    read: false,
  },
  {
    id: 'NT-3',
    type: 'appointment',
    title: 'Appointment rescheduled',
    message: 'Dr. Michael Johnson moved 2 appointments to 3:00 PM.',
    createdAt: daysFromNow(-0.12),
    read: false,
  },
  {
    id: 'NT-4',
    type: 'billing',
    title: 'Payment received',
    message: '$1,240.00 received for INV-2026-0042.',
    createdAt: daysFromNow(-0.3),
    read: true,
  },
  {
    id: 'NT-5',
    type: 'lab',
    title: 'Critical value alert',
    message: 'Potassium 6.2 mmol/L flagged for patient PT-1017.',
    createdAt: daysFromNow(-0.6),
    read: true,
  },
  {
    id: 'NT-6',
    type: 'admission',
    title: 'Patient discharged',
    message: 'Ava Martinez discharged from Pediatrics.',
    createdAt: daysFromNow(-1.2),
    read: true,
  },
];

export const db = {
  users,
  departments,
  doctors,
  patients,
  appointments,
  invoices,
  beds,
  notifications,
};

export const findById = (collection, id) =>
  db[collection].find((item) => String(item.id) === String(id));

/** Recompute department aggregates from live collections. */
export const withDepartmentStats = (department) => {
  const departmentBeds = db.beds.filter((bed) => bed.departmentId === department.id);
  return {
    ...department,
    totalBeds: departmentBeds.length,
    occupiedBeds: departmentBeds.filter((bed) => bed.status === 'occupied').length,
    availableBeds: departmentBeds.filter((bed) => bed.status === 'available').length,
    doctorsCount: db.doctors.filter((doctor) => doctor.departmentId === department.id).length,
    patientsCount: db.patients.filter((patient) => patient.departmentId === department.id).length,
  };
};
