import {
  CITIES,
  FIRST_NAMES,
  LAST_NAMES,
  STREETS,
  createRandom,
  daysFromNow,
  toDateOnly,
} from '../random';
import { DEPARTMENT_SEED, SPECIALIZATIONS_BY_DEPARTMENT } from './departments';

const rnd = createRandom(20261022);

const DOCTOR_FIRST = [
  'Sarah',
  'Michael',
  'Aisha',
  'Robert',
  'Elena',
  'Rahul',
  'Grace',
  'Thomas',
  'Nadia',
  'William',
  'Sophie',
  'Daniel',
  'Fatima',
  'Andrew',
  'Laura',
  'Vikram',
  'Hannah',
  'Benjamin',
  'Chloe',
  'Marcus',
  'Yara',
  'Owen',
  'Isabel',
  'Kevin',
];
const QUALIFICATIONS = [
  'MBBS, MD',
  'MBBS, MS',
  'MD, FACC',
  'MD, PhD',
  'DO, FACP',
  'MBBS, DNB',
  'MD, FRCS',
];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Seeded same-day times can land later today; clamp those to one hour ago. */
const pastOnly = (iso) =>
  new Date(iso) > new Date() ? new Date(Date.now() - 60 * 60 * 1000).toISOString() : iso;

const email = (first, last, domain = 'medicare.example.com') =>
  `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + `@${domain}`;
const phone = () =>
  `+1 ${rnd.int(201, 989)} ${rnd.int(200, 999)} ${String(rnd.int(0, 9999)).padStart(4, '0')}`;

// ---------- Doctors ----------
const clinicalDepartments = DEPARTMENT_SEED.filter((d) => d.id !== 'DEP-10');

export const doctors = DOCTOR_FIRST.map((firstName, index) => {
  const department = clinicalDepartments[index % clinicalDepartments.length];
  const lastName = LAST_NAMES[(index * 7) % LAST_NAMES.length];
  const workingDays = rnd.sample(DAYS, rnd.int(4, 5));
  return {
    id: `DR-${101 + index}`,
    firstName,
    lastName,
    name: `Dr. ${firstName} ${lastName}`,
    email: email(firstName, lastName),
    phone: phone(),
    gender: index % 2 === 0 ? 'female' : 'male',
    specialization: rnd.pick(SPECIALIZATIONS_BY_DEPARTMENT[department.id]),
    departmentId: department.id,
    departmentName: department.name,
    qualification: rnd.pick(QUALIFICATIONS),
    experience: rnd.int(3, 28),
    status: rnd.weighted([
      ['available', 7],
      ['in_surgery', 1.5],
      ['on_leave', 0.8],
      ['off_duty', 1],
    ]),
    rating: rnd.float(3.9, 5, 1),
    consultationFee: rnd.int(8, 30) * 10,
    patientsCount: rnd.int(80, 1400),
    room: `${department.code}-${rnd.int(101, 330)}`,
    schedule: DAYS.filter((day) => workingDays.includes(day)).map((day) => ({
      day,
      start: rnd.pick(['08:00', '09:00', '10:00']),
      end: rnd.pick(['15:00', '16:00', '17:00', '18:00']),
    })),
    bio: `Board-certified specialist in ${department.name.toLowerCase()} with a focus on evidence-based, patient-centred care.`,
    avatar: null,
    joinedAt: daysFromNow(-rnd.int(200, 4000)),
    createdAt: daysFromNow(-rnd.int(200, 4000)),
  };
});

// ---------- Departments (derived counts are filled in by db.js) ----------
export const departments = DEPARTMENT_SEED.map((department) => {
  const head = doctors.find((doctor) => doctor.departmentId === department.id);
  return {
    ...department,
    headDoctorId: head?.id ?? null,
    headDoctorName: head?.name ?? '—',
    phone: phone(),
    email: `${department.code.toLowerCase()}@medicare.example.com`,
    status: 'active',
    staffCount: rnd.int(12, 64),
    createdAt: daysFromNow(-3000),
  };
});

// ---------- Patients ----------
const CONDITIONS = [
  'Hypertension',
  'Type 2 Diabetes',
  'Asthma',
  'Coronary artery disease',
  'Migraine',
  'Osteoarthritis',
  'Chronic kidney disease',
  'COPD',
  'Hypothyroidism',
  'Atrial fibrillation',
  'Pneumonia',
  'Appendicitis',
  'Fracture',
];
const ALLERGIES = [
  'Penicillin',
  'Peanuts',
  'Latex',
  'Sulfa drugs',
  'Aspirin',
  'Shellfish',
  'Ibuprofen',
];
const INSURERS = ['BlueCross', 'Aetna', 'UnitedHealth', 'Cigna', 'Humana', 'Medicare', 'Self-pay'];
const RELATIONS = ['Spouse', 'Parent', 'Sibling', 'Child', 'Friend'];

export const patients = Array.from({ length: 300 }, (_, index) => {
  const gender = rnd.bool() ? 'female' : 'male';
  const firstName = rnd.pick(FIRST_NAMES);
  const lastName = rnd.pick(LAST_NAMES);
  const doctor = rnd.pick(doctors);
  const [city, state] = rnd.pick(CITIES);
  const age = rnd.weighted([
    [rnd.int(1, 17), 2],
    [rnd.int(18, 45), 4],
    [rnd.int(46, 70), 4],
    [rnd.int(71, 92), 2],
  ]);
  const dob = new Date();
  dob.setFullYear(dob.getFullYear() - age, rnd.int(0, 11), rnd.int(1, 28));
  const status = rnd.weighted([
    ['outpatient', 5],
    ['admitted', 3],
    ['discharged', 3],
    ['under_observation', 1],
    ['critical', 0.6],
  ]);
  const registeredDaysAgo = rnd.int(1, 900);
  return {
    id: `PT-${1001 + index}`,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    gender,
    dateOfBirth: toDateOnly(dob.toISOString()),
    age,
    bloodGroup: rnd.pick(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    phone: phone(),
    email: email(firstName, `${lastName}${index}`, 'mail.example.com'),
    address: {
      street: `${rnd.int(10, 9800)} ${rnd.pick(STREETS)}`,
      city,
      state,
      postalCode: String(rnd.int(10000, 99999)),
    },
    emergencyContact: {
      name: `${rnd.pick(FIRST_NAMES)} ${lastName}`,
      phone: phone(),
      relation: rnd.pick(RELATIONS),
    },
    doctorId: doctor.id,
    doctorName: doctor.name,
    departmentId: doctor.departmentId,
    departmentName: doctor.departmentName,
    status,
    conditions: rnd.sample(CONDITIONS, rnd.int(0, 2)),
    allergies: rnd.sample(
      ALLERGIES,
      rnd.weighted([
        [0, 6],
        [1, 3],
        [2, 1],
      ]),
    ),
    insuranceProvider: rnd.pick(INSURERS),
    insuranceNumber: `INS-${rnd.int(100000, 999999)}`,
    admittedAt: ['admitted', 'critical', 'under_observation'].includes(status)
      ? pastOnly(daysFromNow(-rnd.int(0, 12), rnd.int(0, 23)))
      : null,
    lastVisit: daysFromNow(-rnd.int(0, 120)),
    createdAt: daysFromNow(-registeredDaysAgo),
    updatedAt: daysFromNow(-rnd.int(0, Math.min(registeredDaysAgo, 30))),
  };
});

// ---------- Appointments ----------
const APPOINTMENT_TYPES = [
  'Consultation',
  'Follow-up',
  'Check-up',
  'Procedure',
  'Emergency',
  'Teleconsultation',
];
const REASONS = [
  'Chest pain evaluation',
  'Routine check-up',
  'Post-operative review',
  'Blood pressure follow-up',
  'Persistent headache',
  'Knee pain',
  'Diabetes management',
  'Vaccination',
  'Lab results review',
  'Shortness of breath',
  'Back pain',
  'Skin rash',
  'Fever and cough',
  'Pre-surgery assessment',
];

/**
 * Body-map pain records for reasons that involve pain. Derived from the index (not `rnd`) so
 * adding them leaves every other seeded value unchanged.
 */
const PAIN_BY_REASON = {
  'Chest pain evaluation': (i) => ({
    areas: [
      { code: 'chest', view: 'front' },
      ...(i % 3 === 0 ? [{ code: 'left_arm', view: 'front' }] : []),
    ],
    severity: i % 2 ? 'moderate' : 'severe',
    type: 'dull',
    duration: '1_3_days',
    description: 'Pressure-like pain behind the breastbone, worse on exertion.',
  }),
  'Persistent headache': (i) => ({
    areas: [
      { code: 'forehead', view: 'front' },
      ...(i % 2 ? [{ code: 'neck', view: 'back' }] : []),
    ],
    severity: 'moderate',
    type: 'throbbing',
    duration: '1_4_weeks',
    description: 'Daily headaches, worse in the afternoon; some sensitivity to light.',
  }),
  'Knee pain': (i) => ({
    areas: [{ code: i % 2 ? 'right_knee' : 'left_knee', view: 'front' }],
    severity: i % 3 === 0 ? 'severe' : 'mild',
    type: 'stiffness',
    duration: '1_3_months',
    description: 'Pain when climbing stairs; stiffness after sitting.',
  }),
  'Back pain': (i) => ({
    areas: [
      { code: 'lower_back', view: 'back' },
      { code: 'lumbar', view: 'back' },
      ...(i % 2 ? [{ code: 'right_thigh', view: 'back' }] : []),
    ],
    severity: 'moderate',
    type: i % 2 ? 'shooting' : 'dull',
    duration: 'over_3_months',
    description: 'Lower back pain, sometimes radiating down the leg.',
  }),
  'Post-operative review': () => ({
    areas: [{ code: 'abdomen', view: 'front' }],
    severity: 'mild',
    type: 'dull',
    duration: '1_4_weeks',
    description: 'Mild soreness around the incision site.',
  }),
};

const BODY_PART_NAMES = {
  chest: 'Chest',
  left_arm: 'Arm - Left',
  forehead: 'Forehead',
  neck: 'Neck',
  right_knee: 'Knee - Right',
  left_knee: 'Knee - Left',
  lower_back: 'Lower Back',
  lumbar: 'Lumbar',
  right_thigh: 'Thigh - Right',
  abdomen: 'Abdomen',
};

const withPain = (appointment, index, patient) => {
  const build = PAIN_BY_REASON[appointment.reason];
  if (!build) return appointment;
  const pain = build(index);
  return {
    ...appointment,
    bodyGender: patient.gender,
    painAreas: pain.areas.map(({ code, view }) => ({
      code,
      name: BODY_PART_NAMES[code],
      view,
      side: code.startsWith('left_') ? 'left' : code.startsWith('right_') ? 'right' : 'center',
    })),
    painDescription: pain.description,
    painSeverity: pain.severity,
    painDuration: pain.duration,
    painType: pain.type,
  };
};

export const appointments = Array.from({ length: 220 }, (_, index) => {
  const patient = rnd.pick(patients);
  const doctor = rnd.bool(0.7) ? doctors.find((d) => d.id === patient.doctorId) : rnd.pick(doctors);
  // Cluster around today so "today" and "upcoming" are always populated.
  const dayOffset =
    index < 18
      ? 0
      : rnd.weighted([
          [rnd.int(-45, -1), 5],
          [rnd.int(1, 30), 4],
        ]);
  const date = daysFromNow(dayOffset, rnd.int(8, 17), rnd.pick([0, 15, 30, 45]));
  const isPast = new Date(date) < new Date();
  const status = isPast
    ? rnd.weighted([
        ['completed', 8],
        ['cancelled', 1],
        ['no_show', 1],
      ])
    : rnd.weighted([
        ['scheduled', 5],
        ['confirmed', 4],
        ['cancelled', 0.6],
      ]);
  const appointment = {
    id: `AP-${5001 + index}`,
    patientId: patient.id,
    patientName: patient.name,
    patientPhone: patient.phone,
    doctorId: doctor.id,
    doctorName: doctor.name,
    departmentId: doctor.departmentId,
    departmentName: doctor.departmentName,
    date,
    duration: rnd.pick([15, 30, 30, 45, 60]),
    room: doctor.room,
    type: rnd.pick(APPOINTMENT_TYPES),
    status,
    reason: rnd.pick(REASONS),
    notes: rnd.bool(0.3) ? 'Patient requested morning slot.' : '',
    createdAt: daysFromNow(Math.min(dayOffset, 0) - rnd.int(1, 20)),
  };
  return withPain(appointment, index, patient);
});

// ---------- Invoices ----------
const SERVICES = [
  ['Consultation fee', 120, 260],
  ['Room charges (per day)', 280, 950],
  ['Laboratory tests', 60, 420],
  ['Radiology - CT scan', 450, 1200],
  ['Radiology - X-ray', 80, 180],
  ['Medication', 30, 600],
  ['Surgical procedure', 1800, 9500],
  ['Physiotherapy session', 70, 160],
  ['Emergency care', 300, 1600],
  ['ICU charges (per day)', 1400, 3200],
];

export const invoices = Array.from({ length: 160 }, (_, index) => {
  const patient = rnd.pick(patients);
  const issuedDaysAgo = rnd.int(0, 120);
  const items = rnd.sample(SERVICES, rnd.int(1, 4)).map(([description, min, max]) => {
    const quantity = description.includes('per day') ? rnd.int(1, 6) : 1;
    return { description, quantity, unitPrice: rnd.int(min, max) };
  });
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const discount = rnd.bool(0.2) ? Math.round(subtotal * 0.1) : 0;
  const tax = Math.round((subtotal - discount) * 0.05);
  const total = subtotal - discount + tax;
  const dueDate = daysFromNow(-issuedDaysAgo + 30);
  const overdueCandidate = new Date(dueDate) < new Date();
  const status = rnd.weighted([
    ['paid', 6],
    ['partial', 1.5],
    [overdueCandidate ? 'overdue' : 'pending', 2.5],
    ['refunded', 0.3],
  ]);
  const paid =
    status === 'paid'
      ? total
      : status === 'partial'
        ? Math.round(total * rnd.float(0.2, 0.8))
        : status === 'refunded'
          ? 0
          : 0;
  return {
    id: `INV-${String(20001 + index)}`,
    invoiceNumber: `INV-${new Date().getFullYear()}-${String(index + 1).padStart(4, '0')}`,
    patientId: patient.id,
    patientName: patient.name,
    departmentId: patient.departmentId,
    departmentName: patient.departmentName,
    items,
    subtotal,
    discount,
    tax,
    total,
    paid,
    balance: total - paid,
    status,
    paymentMethod:
      status === 'pending' || status === 'overdue'
        ? null
        : rnd.pick(['card', 'cash', 'insurance', 'bank_transfer']),
    insuranceProvider: patient.insuranceProvider,
    issuedAt: daysFromNow(-issuedDaysAgo),
    dueDate,
    createdAt: daysFromNow(-issuedDaysAgo),
  };
});
