import { BED_STATUS } from '@/constants/status';
import { db } from '../../db';
import { dayKey, seededRandom, startOfToday } from './clinical';

/**
 * Emergency department dashboard (`GET /dashboards/emergency`).
 *
 * Every ED visit of yesterday and today is generated deterministically from the calendar day
 * (arrival minute, ESI, door-to-doctor time, treatment and disposition). The live board is the set
 * of visits whose arrival is in the past and whose departure is still in the future, so the
 * department evolves naturally between refreshes instead of reshuffling.
 */

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Door-to-provider targets (minutes) by ESI level. */
export const ESI_TARGET_MINUTES = { 1: 0, 2: 10, 3: 30, 4: 60, 5: 120 };

const ESI_LABELS = {
  1: 'Resuscitation',
  2: 'Emergent',
  3: 'Urgent',
  4: 'Less urgent',
  5: 'Non-urgent',
};

/** Relative arrival volume per hour of day (late-morning and evening peaks). */
const HOURLY_WEIGHTS = [
  2, 1.6, 1.3, 1.1, 1, 1.1, 1.6, 2.4, 3.4, 4.2, 4.6, 4.6, 4.4, 4.2, 4.1, 4.1, 4.2, 4.4, 4.6, 4.4,
  3.9, 3.4, 2.9, 2.4,
];

const COMPLAINTS = {
  1: [
    'Cardiac arrest',
    'Major trauma - RTC',
    'Respiratory arrest',
    'Anaphylaxis',
    'Status epilepticus',
  ],
  2: [
    'Chest pain - suspected ACS',
    'Stroke symptoms (FAST +)',
    'Sepsis - fever and hypotension',
    'Severe shortness of breath',
    'Overdose',
    'GI bleed',
  ],
  3: [
    'Abdominal pain',
    'Fall with hip pain',
    'Shortness of breath',
    'Fever and vomiting',
    'Headache - sudden onset',
    'Syncope',
    'Diabetic - high glucose',
  ],
  4: [
    'Laceration - hand',
    'Ankle injury',
    'Urinary symptoms',
    'Back pain',
    'Ear pain',
    'Minor head injury',
    'Wrist injury',
  ],
  5: [
    'Sore throat',
    'Rash',
    'Prescription request',
    'Insect bite',
    'Cold symptoms',
    'Dressing change',
  ],
};

const ADMITTING_DEPARTMENTS = {
  1: ['DEP-07', 'DEP-07', 'DEP-02'],
  2: ['DEP-02', 'DEP-03', 'DEP-07', 'DEP-08', 'DEP-04'],
  3: ['DEP-08', 'DEP-04', 'DEP-06', 'DEP-05', 'DEP-03'],
  4: ['DEP-06', 'DEP-04', 'DEP-08'],
  5: ['DEP-08'],
};

/** Treatment areas by acuity; patients overflow into the next area, then the corridor. */
const AREAS = [
  { key: 'resus', label: 'Resus', prefix: 'R', size: 4, esi: [1, 2] },
  { key: 'majors', label: 'Majors', prefix: 'M', size: 14, esi: [2, 3] },
  { key: 'minors', label: 'Fast track', prefix: 'F', size: 8, esi: [4, 5] },
];

const range = ([min, max], rnd) => rnd.int(min, max);

const DOOR_TO_DOCTOR = { 1: [0, 2], 2: [3, 16], 3: [8, 55], 4: [15, 115], 5: [20, 150] };
const TREATMENT = { 1: [60, 150], 2: [50, 120], 3: [40, 100], 4: [20, 50], 5: [10, 30] };
const ADMIT_PROBABILITY = { 1: 0.85, 2: 0.55, 3: 0.3, 4: 0.05, 5: 0.01 };
const AMBULANCE_PROBABILITY = { 1: 0.95, 2: 0.6, 3: 0.35, 4: 0.12, 5: 0.03 };

/** Ambulances pre-alert the department this many minutes before arrival. */
const PRE_ALERT_MINUTES = 60;

const edClinicians = () => {
  const emergency = db.doctors.filter((doctor) => doctor.departmentId === 'DEP-01');
  const support = db.doctors.filter((doctor) => doctor.departmentId === 'DEP-07');
  return [...emergency, ...support].length ? [...emergency, ...support] : db.doctors;
};

/** All ED visits arriving on the calendar day starting at `dayStart`. */
const generateDay = (dayStart) => {
  const rnd = seededRandom(`ed:${dayKey(dayStart)}`);
  const clinicians = edClinicians();
  const count = 128 + rnd.int(-14, 14);
  const hourEntries = HOURLY_WEIGHTS.map((weight, hour) => [hour, weight]);

  return Array.from({ length: count }, (_, index) => {
    const hour = rnd.weighted(hourEntries);
    const arrivalMs =
      dayStart + hour * HOUR_MS + rnd.int(0, 59) * MINUTE_MS + rnd.int(0, 59) * 1000;
    const esi = rnd.weighted([
      [1, 0.25],
      [2, 1.5],
      [3, 4.4],
      [4, 2.8],
      [5, 1],
    ]);
    const patient = rnd.pick(db.patients);
    const doorToDoctor = range(DOOR_TO_DOCTOR[esi], rnd);
    const treatment = range(TREATMENT[esi], rnd);
    const resultsWait = esi <= 3 || rnd.bool(0.5) ? rnd.int(25, 110) : 0;
    const admit = rnd.bool(ADMIT_PROBABILITY[esi]);
    const dispositionWait = admit ? rnd.int(30, 330) : rnd.int(10, 30);
    const lwbs = esi >= 4 && doorToDoctor > 80 && rnd.bool(0.35);
    const seenAt = arrivalMs + doorToDoctor * MINUTE_MS;
    const leftAt = lwbs ? arrivalMs + rnd.int(45, doorToDoctor - 5) * MINUTE_MS : null;
    const treatedAt = seenAt + treatment * MINUTE_MS;
    const resultsAt = treatedAt + resultsWait * MINUTE_MS;
    const departedAt = lwbs ? leftAt : resultsAt + dispositionWait * MINUTE_MS;
    const admittingDepartmentId = admit ? rnd.pick(ADMITTING_DEPARTMENTS[esi]) : null;

    return {
      id: `EDV-${dayKey(dayStart).slice(4).replace(/\s/g, '')}-${String(index + 1).padStart(3, '0')}`,
      patient,
      esi,
      complaint: rnd.pick(COMPLAINTS[esi]),
      mode: rnd.bool(AMBULANCE_PROBABILITY[esi]) ? 'ambulance' : 'walk_in',
      arrivalMs,
      doorToDoctor,
      seenAt,
      treatedAt,
      resultsAt,
      departedAt,
      lwbs,
      admit,
      admittingDepartmentId,
      bedAssignedAfter: admit ? rnd.int(20, Math.max(25, dispositionWait - 10)) : null,
      clinician: rnd.pick(clinicians),
      unit: `Medic ${rnd.int(11, 58)}`,
      preAlert: rnd.pick([
        'Pre-alert received, team on standby',
        'Crew requests resus bay',
        'IV access obtained en route',
        'Oxygen applied en route',
        'Analgesia given en route',
      ]),
    };
  });
};

const statusAt = (visit, now) => {
  if (now < visit.seenAt) return 'waiting';
  if (now < visit.treatedAt) return 'in_treatment';
  if (now < visit.resultsAt) return 'awaiting_results';
  return visit.admit ? 'admit' : 'discharge';
};

const assignBays = (active) => {
  const free = Object.fromEntries(
    AREAS.map((area) => [
      area.key,
      Array.from({ length: area.size }, (_, index) => `${area.prefix}${index + 1}`),
    ]),
  );
  let corridor = 0;
  const bays = new Map();
  [...active]
    .filter((visit) => visit.status !== 'waiting')
    .sort((a, b) => a.seenAt - b.seenAt)
    .forEach((visit) => {
      const preferred = AREAS.filter((area) => area.esi.includes(visit.esi));
      const area = [...preferred, ...AREAS].find((candidate) => free[candidate.key].length);
      if (area) bays.set(visit.id, { bay: free[area.key].shift(), area: area.label });
      else {
        corridor += 1;
        bays.set(visit.id, { bay: `C${corridor}`, area: 'Corridor' });
      }
    });
  return bays;
};

const minutesBetween = (from, to) => Math.max(0, Math.round((to - from) / MINUTE_MS));

const hourLabel = (hour) => `${String(hour).padStart(2, '0')}:00`;

/** @param {URLSearchParams} searchParams */
// eslint-disable-next-line no-unused-vars
export const buildEmergencyDashboard = (searchParams, user) => {
  const now = Date.now();
  const todayStart = startOfToday(now);
  const visits = [...generateDay(todayStart - DAY_MS), ...generateDay(todayStart)];
  const departmentsById = new Map(db.departments.map((department) => [department.id, department]));

  const active = visits
    .filter((visit) => visit.arrivalMs <= now && visit.departedAt > now)
    .map((visit) => ({ ...visit, status: statusAt(visit, now) }));
  const bays = assignBays(active);
  const today = visits.filter((visit) => visit.arrivalMs >= todayStart && visit.arrivalMs <= now);
  const seenToday = today.filter((visit) => !visit.lwbs && visit.seenAt <= now);
  const lwbsToday = today.filter((visit) => visit.lwbs && visit.departedAt <= now);

  const board = active
    .map((visit) => {
      const waiting = visit.status === 'waiting';
      const waitMinutes = waiting
        ? minutesBetween(visit.arrivalMs, now)
        : minutesBetween(visit.arrivalMs, visit.seenAt);
      const target = ESI_TARGET_MINUTES[visit.esi];
      const location = bays.get(visit.id) ?? { bay: 'WR', area: 'Waiting room' };
      return {
        id: visit.id,
        bay: location.bay,
        area: location.area,
        patientId: visit.patient.id,
        patientName: visit.patient.name,
        age: visit.patient.age,
        gender: visit.patient.gender,
        esi: visit.esi,
        complaint: visit.complaint,
        mode: visit.mode,
        arrivalAt: new Date(visit.arrivalMs).toISOString(),
        waitMinutes,
        targetMinutes: target,
        overTarget: waitMinutes > target,
        lengthOfStayMinutes: minutesBetween(visit.arrivalMs, now),
        clinicianId: waiting ? null : visit.clinician.id,
        clinicianName: waiting ? null : visit.clinician.name,
        status: visit.status,
      };
    })
    .sort((a, b) => a.esi - b.esi || new Date(a.arrivalAt) - new Date(b.arrivalAt));

  const ambulances = visits
    .filter(
      (visit) =>
        visit.mode === 'ambulance' &&
        visit.arrivalMs > now &&
        visit.arrivalMs - now <= PRE_ALERT_MINUTES * MINUTE_MS,
    )
    .sort((a, b) => a.arrivalMs - b.arrivalMs)
    .map((visit) => ({
      id: `AMB-${visit.id}`,
      unit: visit.unit,
      eta: new Date(visit.arrivalMs).toISOString(),
      etaMinutes: Math.max(1, Math.ceil((visit.arrivalMs - now) / MINUTE_MS)),
      esi: visit.esi,
      complaint: visit.complaint,
      age: visit.patient.age,
      gender: visit.patient.gender,
      notes: visit.preAlert,
    }));

  const currentHour = new Date(now).getHours();
  const arrivalsByHour = Array.from({ length: currentHour + 1 }, (_, hour) => {
    const inHour = today.filter((visit) => new Date(visit.arrivalMs).getHours() === hour);
    return {
      hour: hourLabel(hour),
      walkIn: inHour.filter((visit) => visit.mode === 'walk_in').length,
      ambulance: inHour.filter((visit) => visit.mode === 'ambulance').length,
    };
  });

  const boarding = board
    .filter((row) => row.status === 'admit')
    .map((row) => {
      const visit = active.find((item) => item.id === row.id);
      const department = departmentsById.get(visit.admittingDepartmentId);
      const decidedAt = visit.resultsAt;
      const assigned = now >= decidedAt + visit.bedAssignedAfter * MINUTE_MS;
      const availableBeds = db.beds.filter(
        (bed) =>
          bed.departmentId === visit.admittingDepartmentId && bed.status === BED_STATUS.AVAILABLE,
      );
      return {
        id: row.id,
        patientId: row.patientId,
        patientName: row.patientName,
        esi: row.esi,
        bay: row.bay,
        departmentId: department?.id ?? null,
        departmentName: department?.name ?? 'General Medicine',
        requestedAt: new Date(decidedAt).toISOString(),
        boardingMinutes: minutesBetween(decidedAt, now),
        bedStatus: assigned && availableBeds.length ? 'assigned' : 'requested',
        bedNumber: assigned ? (availableBeds[0]?.number ?? null) : null,
        availableBeds: availableBeds.length,
      };
    })
    .sort((a, b) => b.boardingMinutes - a.boardingMinutes);

  const yesterdaySameTime = visits.filter(
    (visit) => visit.arrivalMs >= todayStart - DAY_MS && visit.arrivalMs <= now - DAY_MS,
  ).length;
  const avgDoorToDoctor = seenToday.length
    ? Math.round(seenToday.reduce((sum, visit) => sum + visit.doorToDoctor, 0) / seenToday.length)
    : 0;

  return {
    generatedAt: new Date(now).toISOString(),
    targets: ESI_TARGET_MINUTES,
    summary: {
      inDepartment: board.length,
      capacity: AREAS.reduce((sum, area) => sum + area.size, 0),
      waiting: board.filter((row) => row.status === 'waiting').length,
      waitingOverTarget: board.filter((row) => row.status === 'waiting' && row.overTarget).length,
      avgDoorToDoctor,
      doorToDoctorTarget: 30,
      arrivalsToday: today.length,
      arrivalsYesterdaySameTime: yesterdaySameTime,
      lwbsCount: lwbsToday.length,
      lwbsRate: today.length ? Math.round((lwbsToday.length / today.length) * 1000) / 10 : 0,
      ambulancesInbound: ambulances.length,
      boarding: boarding.length,
    },
    triage: [1, 2, 3, 4, 5].map((level) => ({
      level,
      label: ESI_LABELS[level],
      count: board.filter((row) => row.esi === level).length,
      targetMinutes: ESI_TARGET_MINUTES[level],
    })),
    board,
    ambulances,
    arrivalsByHour,
    boarding,
  };
};
