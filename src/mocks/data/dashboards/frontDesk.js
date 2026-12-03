import { APPOINTMENT_STATUS, DOCTOR_STATUS, PATIENT_STATUS } from '@/constants/status';
import { db } from '../../db';
import { createRandom } from '../../random';
import { isToday, seedFor, startOfDay } from './doctor';

/**
 * Front desk board: today's check-in queue (booked visits + walk-ins), doctor availability,
 * hourly load and newest registrations. Arrival and consultation times are seeded per visit,
 * so a visit's state only changes as the clock moves - never between two refreshes.
 */

const MINUTE_MS = 60 * 1000;
const CLINIC_OPEN_HOUR = 8;
const CLINIC_CLOSE_HOUR = 18;
const ARRIVED_GRACE_MINUTES = 10;
const SLOT_MINUTES = 15;
const BOARD_SIZE = 10;
const INPATIENT_STATUSES = [
  PATIENT_STATUS.ADMITTED,
  PATIENT_STATUS.CRITICAL,
  PATIENT_STATUS.UNDER_OBSERVATION,
];
const WALK_IN_REASONS = [
  'Fever and cough',
  'Minor injury',
  'Prescription refill',
  'Dressing change',
  'Sore throat',
  'Blood pressure check',
];

const minutesBetween = (from, to) => Math.max(0, Math.round((to - from) / MINUTE_MS));

/**
 * Queue state for a visit from its seeded arrival and consultation start.
 * expected -> arrived (checked in < 10 min ago) -> waiting -> with_doctor -> completed
 */
const visitState = ({ arrivalAt, seenAt, endsAt }, now) => {
  if (arrivalAt > now) return { status: 'expected', waitMinutes: null };
  if (seenAt > now) {
    const waited = minutesBetween(arrivalAt, now);
    return { status: waited < ARRIVED_GRACE_MINUTES ? 'arrived' : 'waiting', waitMinutes: waited };
  }
  return {
    status: endsAt > now ? 'with_doctor' : 'completed',
    waitMinutes: minutesBetween(arrivalAt, seenAt),
  };
};

const appointmentVisit = (appointment, now) => {
  const rnd = createRandom(seedFor(appointment.id, 'arrival'));
  const start = new Date(appointment.date).getTime();
  const base = {
    id: appointment.id,
    appointmentId: appointment.id,
    kind: 'appointment',
    patientId: appointment.patientId,
    patientName: appointment.patientName,
    appointmentTime: appointment.date,
    doctorId: appointment.doctorId,
    doctorName: appointment.doctorName,
    departmentName: appointment.departmentName,
    reason: appointment.reason,
    duration: appointment.duration,
  };

  if (appointment.status === APPOINTMENT_STATUS.NO_SHOW) {
    return { ...base, arrivalAt: null, status: 'no_show', waitMinutes: null };
  }

  const arrivalAt = start - rnd.int(-5, 30) * MINUTE_MS;
  const seenAt = Math.max(arrivalAt + 2 * MINUTE_MS, start + rnd.int(0, 25) * MINUTE_MS);
  const endsAt = seenAt + appointment.duration * MINUTE_MS;

  if (appointment.status === APPOINTMENT_STATUS.COMPLETED) {
    // Already closed in the appointments module: never show it as still in progress.
    const seen = Math.min(seenAt, now);
    const arrived = Math.min(arrivalAt, seen);
    return {
      ...base,
      arrivalAt: new Date(arrived).toISOString(),
      status: 'completed',
      waitMinutes: minutesBetween(arrived, seen),
    };
  }

  const state = visitState({ arrivalAt, seenAt, endsAt }, now);
  return {
    ...base,
    arrivalAt: state.status === 'expected' ? null : new Date(arrivalAt).toISOString(),
    ...state,
  };
};

const buildWalkIns = (now) => {
  const today = startOfDay();
  const rnd = createRandom(seedFor('walk-ins', today.toDateString()));
  const opensAt = today.getTime() + CLINIC_OPEN_HOUR * 60 * MINUTE_MS;
  if (now <= opensAt) return [];

  const doctors = db.doctors.filter(
    (doctor) =>
      doctor.status === DOCTOR_STATUS.AVAILABLE &&
      ['DEP-01', 'DEP-08', 'DEP-05'].includes(doctor.departmentId),
  );
  const patients = db.patients.filter((patient) => !INPATIENT_STATUSES.includes(patient.status));
  const openMinutes = minutesBetween(opensAt, now);
  const count = Math.min(rnd.int(4, 7), Math.max(1, Math.floor(openMinutes / 25)));

  return Array.from({ length: count }, (_, index) => {
    const patient = rnd.pick(patients);
    const doctor = rnd.pick(doctors.length ? doctors : db.doctors);
    const arrivalAt = opensAt + rnd.int(0, openMinutes) * MINUTE_MS;
    const seenAt = arrivalAt + rnd.int(6, 45) * MINUTE_MS;
    const endsAt = seenAt + rnd.pick([10, 15, 20]) * MINUTE_MS;
    const state = visitState({ arrivalAt, seenAt, endsAt }, now);
    return {
      id: `WALKIN-${today.toISOString().slice(0, 10)}-${index + 1}`,
      appointmentId: null,
      kind: 'walk_in',
      patientId: patient.id,
      patientName: patient.name,
      appointmentTime: null,
      doctorId: doctor.id,
      doctorName: doctor.name,
      departmentName: doctor.departmentName,
      reason: rnd.pick(WALK_IN_REASONS),
      duration: Math.round((endsAt - seenAt) / MINUTE_MS),
      arrivalAt: new Date(arrivalAt).toISOString(),
      ...state,
    };
  });
};

const pad = (value) => String(value).padStart(2, '0');

const withTokens = (visits) => {
  const ordered = [...visits].sort(
    (a, b) =>
      new Date(a.appointmentTime ?? a.arrivalAt) - new Date(b.appointmentTime ?? b.arrivalAt),
  );
  let booked = 0;
  let walkIns = 0;
  return ordered.map((visit) => ({
    ...visit,
    token: visit.kind === 'walk_in' ? `W-${pad(++walkIns)}` : `A-${pad(++booked)}`,
  }));
};

/** First 15-minute slot from now that does not overlap one of the doctor's visits today. */
const nextFreeSlot = (doctorId, visits, now) => {
  const busy = visits
    .filter((visit) => visit.doctorId === doctorId && visit.status !== 'no_show')
    .map((visit) => {
      const start = new Date(visit.appointmentTime ?? visit.arrivalAt).getTime();
      return [start, start + visit.duration * MINUTE_MS];
    })
    .sort((a, b) => a[0] - b[0]);
  let candidate = Math.ceil(now / (SLOT_MINUTES * MINUTE_MS)) * SLOT_MINUTES * MINUTE_MS;
  busy.forEach(([start, end]) => {
    if (candidate >= start && candidate < end) candidate = end;
  });
  const closesAt = startOfDay().getTime() + CLINIC_CLOSE_HOUR * 60 * MINUTE_MS;
  return candidate >= closesAt ? null : new Date(candidate).toISOString();
};

const AVAILABILITY_RANK = { available: 0, busy: 1, on_break: 2, off: 3 };

const buildDoctorBoard = (visits, now) => {
  const hourSeed = new Date(now).getHours();
  const activeIds = new Set(visits.map((visit) => visit.doctorId));
  const doctors = [
    ...db.doctors.filter((doctor) => activeIds.has(doctor.id)),
    ...db.doctors.filter((doctor) => !activeIds.has(doctor.id)),
  ].slice(0, Math.max(BOARD_SIZE, activeIds.size));

  return doctors
    .map((doctor) => {
      const waiting = visits.filter(
        (visit) => visit.doctorId === doctor.id && ['arrived', 'waiting'].includes(visit.status),
      ).length;
      const withPatient = visits.some(
        (visit) => visit.doctorId === doctor.id && visit.status === 'with_doctor',
      );
      let status = 'available';
      let note = null;
      if ([DOCTOR_STATUS.ON_LEAVE, DOCTOR_STATUS.OFF_DUTY].includes(doctor.status)) {
        status = 'off';
        note = doctor.status === DOCTOR_STATUS.ON_LEAVE ? 'On leave' : 'Off duty';
      } else if (doctor.status === DOCTOR_STATUS.IN_SURGERY) {
        status = 'busy';
        note = 'In surgery';
      } else if (withPatient) {
        status = 'busy';
        note = 'With patient';
      } else if (createRandom(seedFor(doctor.id, 'break', hourSeed)).bool(0.15)) {
        status = 'on_break';
      }
      return {
        id: doctor.id,
        name: doctor.name,
        departmentName: doctor.departmentName,
        specialization: doctor.specialization,
        room: doctor.room,
        status,
        note,
        patientsWaiting: waiting,
        nextFreeSlot: status === 'off' ? null : nextFreeSlot(doctor.id, visits, now),
      };
    })
    .sort(
      (a, b) =>
        AVAILABILITY_RANK[a.status] - AVAILABILITY_RANK[b.status] ||
        b.patientsWaiting - a.patientsWaiting ||
        a.name.localeCompare(b.name),
    )
    .slice(0, BOARD_SIZE);
};

const buildHourlyLoad = (visits) =>
  Array.from({ length: CLINIC_CLOSE_HOUR - CLINIC_OPEN_HOUR + 1 }, (_, index) => {
    const hour = CLINIC_OPEN_HOUR + index;
    const inHour = (iso) => iso && new Date(iso).getHours() === hour;
    return {
      hour,
      booked: visits.filter(
        (visit) => visit.kind === 'appointment' && inHour(visit.appointmentTime),
      ).length,
      walkIns: visits.filter((visit) => visit.kind === 'walk_in' && inHour(visit.arrivalAt)).length,
    };
  });

const CHECKED_IN_STATUSES = ['arrived', 'waiting', 'with_doctor', 'completed'];

/** `GET /dashboards/front-desk` - today's reception board. */
export const buildFrontDeskDashboard = () => {
  const now = Date.now();
  const appointments = db.appointments.filter(
    (item) => isToday(item.date) && item.status !== APPOINTMENT_STATUS.CANCELLED,
  );
  const queue = withTokens([
    ...appointments.map((appointment) => appointmentVisit(appointment, now)),
    ...buildWalkIns(now),
  ]);
  const checkedIn = queue.filter((visit) => CHECKED_IN_STATUSES.includes(visit.status));
  const waits = checkedIn
    .map((visit) => visit.waitMinutes)
    .filter((value) => typeof value === 'number');

  return {
    stats: {
      appointmentsToday: appointments.length,
      checkedIn: checkedIn.length,
      waitingNow: queue.filter((visit) => ['arrived', 'waiting'].includes(visit.status)).length,
      avgWaitMinutes: waits.length
        ? Math.round(waits.reduce((sum, value) => sum + value, 0) / waits.length)
        : 0,
      walkIns: queue.filter((visit) => visit.kind === 'walk_in').length,
      noShows: queue.filter((visit) => visit.status === 'no_show').length,
    },
    queue,
    doctors: buildDoctorBoard(queue, now),
    appointmentsByHour: buildHourlyLoad(queue),
    recentRegistrations: [...db.patients]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6)
      .map((patient) => ({
        id: patient.id,
        name: patient.name,
        age: patient.age,
        gender: patient.gender,
        phone: patient.phone,
        insuranceProvider: patient.insuranceProvider,
        createdAt: patient.createdAt,
      })),
    generatedAt: new Date(now).toISOString(),
  };
};
