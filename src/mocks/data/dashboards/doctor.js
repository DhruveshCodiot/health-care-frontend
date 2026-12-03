import {
  ADMISSION_STATUS,
  APPOINTMENT_STATUS,
  LAB_STATUS,
  PATIENT_STATUS,
} from '@/constants/status';
import { ROLES } from '@/constants/roles';
import { hashString } from '@/utils/helpers';
import { db } from '../../db';
import { createRandom } from '../../random';
import { nextId } from '../../utils';
import '../admissions';
import '../laboratory';
import '../pharmacy';
import { staff } from '../staff';

/**
 * Doctor dashboard: one physician's day - ward rounds, clinic schedule, results to review,
 * tasks and a weekly appointment trend. Built from the shared mock db so every number matches
 * the admissions, appointments, laboratory and pharmacy screens.
 */

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const INPATIENT_STATUSES = [
  PATIENT_STATUS.ADMITTED,
  PATIENT_STATUS.CRITICAL,
  PATIENT_STATUS.UNDER_OBSERVATION,
];
const OPEN_APPOINTMENT_STATUSES = [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED];
const RESULTED_LAB_STATUSES = [LAB_STATUS.COMPLETED, LAB_STATUS.CRITICAL];
const LAB_REVIEW_WINDOW_DAYS = 7;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---------- shared date helpers (also used by the other role dashboards in this folder) ----------

export const startOfDay = (value = new Date()) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

export const isOnDay = (iso, day) => startOfDay(iso).getTime() === startOfDay(day).getTime();

export const isToday = (iso) => isOnDay(iso, new Date());

/** Stable seed for a key, so generated extras do not change between requests. */
export const seedFor = (...parts) => Math.abs(hashString(parts.join('|'))) + 1;

const dayOffset = (offset) => {
  const date = startOfDay();
  date.setDate(date.getDate() + offset);
  return date;
};

const atTime = (day, minutesFromMidnight) =>
  new Date(startOfDay(day).getTime() + minutesFromMidnight * MINUTE_MS);

// =====================================================================================
// Clinic top-up for doctors who have a login (the demo "doctor@medicare.com" account).
//
// The seeded appointments spread ~18 visits a day across 24 doctors, which leaves the
// signed-in doctor with an empty clinic. At module load we add a deterministic outpatient
// clinic (3 days either side of today) to `db.appointments`, so the appointments list,
// patient pages, front desk and this dashboard all see the same visits.
// =====================================================================================

const CLINIC_TYPES = [
  ['Consultation', 4],
  ['Follow-up', 5],
  ['Check-up', 2],
  ['Procedure', 1],
  ['Teleconsultation', 1],
];
const CLINIC_REASONS = [
  'Blood pressure follow-up',
  'Chest pain evaluation',
  'Lab results review',
  'Post-discharge review',
  'Medication review',
  'Shortness of breath',
  'Pre-procedure assessment',
  'Palpitations',
];
const CLINIC_START_MINUTES = 9 * 60;
const CLINIC_SLOTS = 16; // 09:00 - 16:30 in 30-minute slots

const seedDoctorClinic = (doctor) => {
  const rnd = createRandom(seedFor(doctor.id, 'clinic'));
  const panel = db.patients.filter(
    (patient) => patient.doctorId === doctor.id && !INPATIENT_STATUSES.includes(patient.status),
  );
  const outpatients = db.patients.filter((patient) => !INPATIENT_STATUSES.includes(patient.status));
  const pool = panel.length >= 8 ? panel : [...panel, ...rnd.sample(outpatients, 16)];
  const workingDays = new Set(doctor.schedule?.map((entry) => entry.day));
  const now = Date.now();

  for (let offset = -3; offset <= 3; offset += 1) {
    const day = dayOffset(offset);
    // Always run a clinic today so the demo account has a schedule.
    if (offset !== 0 && !workingDays.has(WEEKDAYS[day.getDay()])) continue;

    const taken = new Set(
      db.appointments
        .filter((item) => item.doctorId === doctor.id && isOnDay(item.date, day))
        .map((item) => new Date(item.date).getHours() * 60 + new Date(item.date).getMinutes()),
    );
    const freeSlots = Array.from(
      { length: CLINIC_SLOTS },
      (_, index) => CLINIC_START_MINUTES + index * 30,
    ).filter((minutes) => !taken.has(minutes));
    const count = Math.max(0, (offset === 0 ? 8 : rnd.int(4, 7)) - taken.size);

    rnd
      .sample(freeSlots, count)
      .sort((a, b) => a - b)
      .forEach((minutes) => {
        const patient = rnd.pick(pool);
        const date = atTime(day, minutes);
        const duration = rnd.pick([15, 30, 30]);
        const ended = date.getTime() + duration * MINUTE_MS <= now;
        const status = ended
          ? rnd.weighted([
              [APPOINTMENT_STATUS.COMPLETED, 9],
              [APPOINTMENT_STATUS.NO_SHOW, 0.6],
              [APPOINTMENT_STATUS.CANCELLED, 0.4],
            ])
          : rnd.weighted([
              [APPOINTMENT_STATUS.CONFIRMED, 5],
              [APPOINTMENT_STATUS.SCHEDULED, 4],
              [APPOINTMENT_STATUS.CANCELLED, 0.4],
            ]);
        db.appointments.push({
          id: nextId(db.appointments, 'AP-', 5000),
          patientId: patient.id,
          patientName: patient.name,
          patientPhone: patient.phone,
          doctorId: doctor.id,
          doctorName: doctor.name,
          departmentId: doctor.departmentId,
          departmentName: doctor.departmentName,
          date: date.toISOString(),
          duration,
          room: doctor.room,
          type: rnd.weighted(CLINIC_TYPES),
          status,
          reason: rnd.pick(CLINIC_REASONS),
          notes: '',
          createdAt: new Date(
            Math.min(date.getTime(), now) - rnd.int(1, 20) * DAY_MS,
          ).toISOString(),
        });
      });
  }
};

db.users
  .filter((user) => user.role === ROLES.DOCTOR && user.doctorId)
  .map((user) => db.doctors.find((doctor) => doctor.id === user.doctorId))
  .filter(Boolean)
  .forEach(seedDoctorClinic);

// =====================================================================================
// Dashboard builder
// =====================================================================================

const ROUND_ACTIONS = [
  'Review overnight vitals',
  'Repeat bloods in the morning',
  'Adjust analgesia',
  'Physiotherapy referral',
  'Update family on progress',
  'Review fluid balance',
  'Step down IV to oral therapy',
];

const ACUITY_BY_PATIENT_STATUS = {
  [PATIENT_STATUS.CRITICAL]: 'critical',
  [PATIENT_STATUS.UNDER_OBSERVATION]: 'observation',
};

const daysSince = (iso, now) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY_MS));

const resolveDoctor = (searchParams, user) => {
  const doctorId = user?.doctorId ?? searchParams.get('doctorId') ?? db.doctors[0]?.id;
  const doctor = db.doctors.find((item) => item.id === doctorId);
  if (!doctor) throw { status: 404, message: 'Doctor not found' };
  return doctor;
};

/** Most out-of-range parameter of a lab order, e.g. "Potassium 6.4 mmol/L". */
const headlineResult = (order) => {
  const rank = { critical: 3, high: 2, low: 2, normal: 0 };
  const results = order.results ?? [];
  const top = [...results].sort((a, b) => (rank[b.flag] ?? 0) - (rank[a.flag] ?? 0))[0];
  if (!top) return null;
  return {
    name: top.name,
    value: top.value,
    unit: top.unit,
    flag: top.flag,
  };
};

const labSeverity = (order) => {
  if (order.status === LAB_STATUS.CRITICAL || order.results?.some((r) => r.flag === 'critical'))
    return 'critical';
  if (order.results?.some((r) => r.flag === 'high' || r.flag === 'low')) return 'abnormal';
  return 'normal';
};

const SEVERITY_RANK = { critical: 0, abnormal: 1, normal: 2 };

const buildLabReviews = (doctor, inpatientIds, now) =>
  db.labOrders
    .filter(
      (order) =>
        (order.doctorId === doctor.id || inpatientIds.has(order.patientId)) &&
        RESULTED_LAB_STATUSES.includes(order.status) &&
        order.completedAt &&
        now - new Date(order.completedAt).getTime() <= LAB_REVIEW_WINDOW_DAYS * DAY_MS,
    )
    .map((order) => ({
      id: order.id,
      patientId: order.patientId,
      patientName: order.patientName,
      testName: order.testName,
      testCode: order.testCode,
      priority: order.priority,
      completedAt: order.completedAt,
      severity: labSeverity(order),
      headline: headlineResult(order),
    }))
    .sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        new Date(b.completedAt) - new Date(a.completedAt),
    );

const buildRounds = (admissions, labReviews, now) => {
  const labByPatient = new Map();
  labReviews.forEach((review) => {
    if (!labByPatient.has(review.patientId)) labByPatient.set(review.patientId, review);
  });

  const acuityRank = { critical: 0, observation: 1, stable: 2 };
  return admissions
    .map((admission) => {
      const patient = db.patients.find((item) => item.id === admission.patientId);
      const rnd = createRandom(seedFor(admission.id, startOfDay().toDateString()));
      const admittedDay = daysSince(admission.admittedAt, now) + 1;
      const acuity = ACUITY_BY_PATIENT_STATUS[patient?.status] ?? 'stable';
      const lab = labByPatient.get(admission.patientId);
      let nextAction = rnd.pick(ROUND_ACTIONS);
      if (acuity === 'critical') nextAction = 'Reassess within the hour';
      else if (lab && lab.severity !== 'normal') nextAction = `Review ${lab.testName}`;
      else if (admittedDay >= 5 && acuity === 'stable') nextAction = 'Plan discharge';

      return {
        id: admission.id,
        patientId: admission.patientId,
        patientName: admission.patientName,
        age: admission.patientAge ?? patient?.age ?? null,
        gender: admission.patientGender ?? patient?.gender ?? null,
        diagnosis: admission.diagnosis ?? admission.reason,
        bedNumber: admission.bedNumber,
        ward: admission.ward,
        admittedAt: admission.admittedAt,
        admittedDay,
        acuity,
        nextAction,
      };
    })
    .sort(
      (a, b) =>
        acuityRank[a.acuity] - acuityRank[b.acuity] || a.bedNumber.localeCompare(b.bedNumber),
    );
};

const buildSchedule = (doctor) =>
  db.appointments
    .filter((item) => item.doctorId === doctor.id && isToday(item.date))
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((item) => ({
      id: item.id,
      date: item.date,
      duration: item.duration,
      patientId: item.patientId,
      patientName: item.patientName,
      type: item.type,
      reason: item.reason,
      status: item.status,
      room: item.room,
    }));

const MESSAGE_TEMPLATES = [
  (bed) => `Patient in ${bed} is asking for a pain review.`,
  (bed) => `Overnight BP readings for ${bed} are on the chart.`,
  (bed) => `Family of the patient in ${bed} would like an update this afternoon.`,
  (bed) => `IV access for ${bed} needs re-siting - please advise.`,
];

const buildTasks = (doctor, rounds, now) => {
  const rnd = createRandom(seedFor(doctor.id, 'tasks', startOfDay().toDateString()));
  const earlierToday = (maxMinutes) => {
    const minutesIntoDay = Math.max(1, Math.floor((now - startOfDay().getTime()) / MINUTE_MS));
    return new Date(
      now - rnd.int(1, Math.min(maxMinutes, minutesIntoDay)) * MINUTE_MS,
    ).toISOString();
  };

  const tasks = [];
  rounds
    .filter((round) => round.acuity === 'critical')
    .slice(0, 2)
    .forEach((round) =>
      tasks.push({
        id: `TSK-CRIT-${round.id}`,
        kind: 'task',
        priority: 'high',
        title: `Reassess ${round.patientName}`,
        detail: `${round.bedNumber} · ${round.diagnosis}`,
        at: earlierToday(90),
        patientId: round.patientId,
      }),
    );

  rounds
    .filter((round) => round.nextAction === 'Plan discharge')
    .slice(0, 2)
    .forEach((round) =>
      tasks.push({
        id: `TSK-DC-${round.id}`,
        kind: 'task',
        priority: 'normal',
        title: `Sign discharge summary - ${round.patientName}`,
        detail: `Day ${round.admittedDay} · ${round.bedNumber}`,
        at: earlierToday(300),
        patientId: round.patientId,
      }),
    );

  db.prescriptions
    .filter((rx) => rx.doctorId === doctor.id && rx.status === 'pending')
    .slice(0, 2)
    .forEach((rx) =>
      tasks.push({
        id: `TSK-${rx.id}`,
        kind: 'task',
        priority: 'normal',
        title: `Co-sign prescription ${rx.id}`,
        detail: `${rx.patientName} · ${rx.itemsCount} item${rx.itemsCount === 1 ? '' : 's'}`,
        at: rx.prescribedAt,
        patientId: rx.patientId,
      }),
    );

  const nurses = staff.filter(
    (member) => member.role === ROLES.NURSE && member.departmentId === doctor.departmentId,
  );
  const senders = nurses.length ? nurses : staff.filter((member) => member.role === ROLES.NURSE);
  rnd.sample(rounds, Math.min(3, rounds.length)).forEach((round, index) => {
    const sender = rnd.pick(senders);
    tasks.push({
      id: `MSG-${doctor.id}-${index + 1}`,
      kind: 'message',
      priority: index === 0 ? 'high' : 'normal',
      title: sender?.name ?? 'Ward nurse',
      detail: rnd.pick(MESSAGE_TEMPLATES)(round.bedNumber),
      at: earlierToday(240),
      from: sender?.designation ?? 'Nurse',
      patientId: round.patientId,
    });
  });

  return tasks.sort(
    (a, b) =>
      (a.priority === 'high' ? 0 : 1) - (b.priority === 'high' ? 0 : 1) ||
      new Date(b.at) - new Date(a.at),
  );
};

const buildWeeklyAppointments = (doctor) =>
  Array.from({ length: 7 }, (_, index) => {
    const day = dayOffset(index - 3);
    const visits = db.appointments.filter(
      (item) =>
        item.doctorId === doctor.id &&
        isOnDay(item.date, day) &&
        item.status !== APPOINTMENT_STATUS.CANCELLED,
    );
    return {
      date: day.toISOString(),
      scheduled: visits.length,
      completed: visits.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED).length,
    };
  });

/**
 * `GET /dashboards/doctor` - a doctor's day. Doctors always see their own dashboard; other
 * staff may pass `?doctorId=` (defaults to the first doctor) and receive `doctorOptions`.
 */
export const buildDoctorDashboard = (searchParams, user) => {
  const now = Date.now();
  const doctor = resolveDoctor(searchParams, user);

  const admissions = db.admissions.filter(
    (admission) =>
      admission.doctorId === doctor.id && admission.status === ADMISSION_STATUS.ADMITTED,
  );
  const inpatientIds = new Set(admissions.map((admission) => admission.patientId));
  const labReviews = buildLabReviews(doctor, inpatientIds, now);
  const rounds = buildRounds(admissions, labReviews, now);
  const schedule = buildSchedule(doctor);
  const activeVisits = schedule.filter((item) => item.status !== APPOINTMENT_STATUS.CANCELLED);
  const dischargesToday = db.admissions.filter(
    (admission) =>
      admission.doctorId === doctor.id && admission.dischargedAt && isToday(admission.dischargedAt),
  ).length;

  return {
    doctor: {
      id: doctor.id,
      name: doctor.name,
      firstName: doctor.firstName,
      lastName: doctor.lastName,
      specialization: doctor.specialization,
      qualification: doctor.qualification,
      departmentId: doctor.departmentId,
      departmentName: doctor.departmentName,
      room: doctor.room,
      status: doctor.status,
    },
    isOwnDashboard: Boolean(user?.doctorId),
    doctorOptions: user?.doctorId
      ? []
      : db.doctors.map((item) => ({
          value: item.id,
          label: `${item.name} · ${item.departmentName}`,
        })),
    stats: {
      myPatients: rounds.length,
      criticalPatients: rounds.filter((round) => round.acuity === 'critical').length,
      appointmentsToday: activeVisits.length,
      appointmentsRemaining: activeVisits.filter(
        (item) => OPEN_APPOINTMENT_STATUSES.includes(item.status) && new Date(item.date) > now,
      ).length,
      pendingLabReviews: labReviews.length,
      criticalLabReviews: labReviews.filter((review) => review.severity === 'critical').length,
      completedToday: activeVisits.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED)
        .length,
      dischargesToday,
    },
    rounds,
    schedule,
    labReviews,
    tasks: buildTasks(doctor, rounds, now),
    weeklyAppointments: buildWeeklyAppointments(doctor),
    generatedAt: new Date(now).toISOString(),
  };
};
