import { ADMISSION_STATUS, LAB_STATUS, PATIENT_STATUS } from '@/constants/status';
import { db } from '../../db';
import { createRandom } from '../../random';
import { lengthOfStayDays } from '../admissions';
import '../laboratory';

/**
 * Clinical dashboard (`GET /dashboards/clinical`).
 *
 * Built from the shared in-memory db (admissions, beds, lab orders) plus deterministic synthetic
 * observations. Observations and isolation status are seeded from the patient id (and the current
 * observation round) so the numbers are stable between requests and agree with the nurse station.
 */

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** FNV-1a string hash -> 32-bit seed. */
const hashSeed = (text) => {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

/** Deterministic generator for any string key (e.g. `${patientId}:obs:${round}`). */
export const seededRandom = (key) => createRandom(hashSeed(String(key)));

/** Local calendar day key, so "daily" synthetic data rolls over at midnight. */
export const dayKey = (time = Date.now()) => new Date(time).toDateString();

export const startOfToday = (now = Date.now()) => {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

// ---------------------------------------------------------------------------------------------
// NEWS2 (Royal College of Physicians, SpO2 scale 1)
// ---------------------------------------------------------------------------------------------
const band = (value, rules) => rules.find(([test]) => test(value))?.[1] ?? 0;

const NEWS2_RULES = {
  respiratoryRate: [
    [(v) => v <= 8, 3],
    [(v) => v <= 11, 1],
    [(v) => v <= 20, 0],
    [(v) => v <= 24, 2],
    [() => true, 3],
  ],
  spo2: [
    [(v) => v <= 91, 3],
    [(v) => v <= 93, 2],
    [(v) => v <= 95, 1],
    [() => true, 0],
  ],
  systolic: [
    [(v) => v <= 90, 3],
    [(v) => v <= 100, 2],
    [(v) => v <= 110, 1],
    [(v) => v <= 219, 0],
    [() => true, 3],
  ],
  heartRate: [
    [(v) => v <= 40, 3],
    [(v) => v <= 50, 1],
    [(v) => v <= 90, 0],
    [(v) => v <= 110, 1],
    [(v) => v <= 130, 2],
    [() => true, 3],
  ],
  temperature: [
    [(v) => v <= 35.0, 3],
    [(v) => v <= 36.0, 1],
    [(v) => v <= 38.0, 0],
    [(v) => v <= 39.0, 1],
    [() => true, 2],
  ],
};

/**
 * @returns {{ score: number, risk: 'low'|'medium'|'high', points: Record<string, number> }}
 *   Aggregate 0-4 low (medium when any single parameter scores 3), 5-6 medium, 7+ high.
 */
export const scoreNews2 = (vitals) => {
  const points = {
    respiratoryRate: band(vitals.respiratoryRate, NEWS2_RULES.respiratoryRate),
    spo2: band(vitals.spo2, NEWS2_RULES.spo2),
    oxygen: vitals.onOxygen ? 2 : 0,
    systolic: band(vitals.systolic, NEWS2_RULES.systolic),
    heartRate: band(vitals.heartRate, NEWS2_RULES.heartRate),
    consciousness: vitals.consciousness === 'A' ? 0 : 3,
    temperature: band(vitals.temperature, NEWS2_RULES.temperature),
  };
  const score = Object.values(points).reduce((sum, value) => sum + value, 0);
  const anyRed = Object.values(points).some((value) => value === 3);
  const risk = score >= 7 ? 'high' : score >= 5 || anyRed ? 'medium' : 'low';
  return { score, risk, points };
};

// ---------------------------------------------------------------------------------------------
// Synthetic observations
// ---------------------------------------------------------------------------------------------

/** Observation frequency (hours) by underlying severity 0-3. */
const OBS_FREQUENCY_HOURS = [6, 4, 2, 1];

const INTENSIVE_CARE_ID = 'DEP-07';

/**
 * Underlying severity for the day: critical patients are sick, observation and intensive care
 * patients borderline, most ward patients stable.
 */
const severityFor = (patient, departmentId) => {
  if (patient?.status === PATIENT_STATUS.CRITICAL) return 3;
  const rnd = seededRandom(`${patient?.id}:severity:${dayKey()}`);
  if (patient?.status === PATIENT_STATUS.UNDER_OBSERVATION || departmentId === INTENSIVE_CARE_ID) {
    return rnd.weighted([
      [1, 5],
      [2, 4],
      [3, 1],
    ]);
  }
  return rnd.weighted([
    [0, 7],
    [1, 2.4],
    [2, 0.6],
  ]);
};

/** Pick a normal or deranged value; probability of derangement grows with severity. */
const vital = (rnd, severity, ranges) => {
  const deranged = rnd.bool([0.05, 0.3, 0.45, 0.6][severity]);
  const level = deranged ? Math.min(3, Math.max(1, severity + rnd.int(-1, 0))) : 0;
  const [min, max] = ranges[level];
  return [min, max];
};

const generateVitals = (rnd, severity) => {
  const [hrMin, hrMax] = vital(rnd, severity, [
    [62, 88],
    [92, 108],
    [112, 128],
    [132, 148],
  ]);
  const [sbpMin, sbpMax] = vital(rnd, severity, [
    [112, 138],
    [102, 110],
    [92, 100],
    [78, 90],
  ]);
  const [spoMin, spoMax] = vital(rnd, severity, [
    [96, 99],
    [94, 95],
    [92, 93],
    [86, 91],
  ]);
  const [tMin, tMax] = vital(rnd, severity, [
    [36.3, 37.6],
    [38.2, 38.9],
    [39.2, 39.8],
    [34.6, 35.0],
  ]);
  const [rrMin, rrMax] = vital(rnd, severity, [
    [13, 19],
    [21, 22],
    [23, 24],
    [25, 32],
  ]);
  const systolic = rnd.int(sbpMin, sbpMax);
  return {
    heartRate: rnd.int(hrMin, hrMax),
    systolic,
    diastolic: Math.round(systolic * rnd.float(0.55, 0.68)),
    spo2: rnd.int(spoMin, spoMax),
    temperature: rnd.float(tMin, tMax, 1),
    respiratoryRate: rnd.int(rrMin, rrMax),
    onOxygen: severity >= 2 ? rnd.bool(0.6) : rnd.bool(0.04),
    consciousness: severity === 3 && rnd.bool(0.3) ? rnd.pick(['V', 'C']) : 'A',
  };
};

/**
 * Latest set of observations for an inpatient. Rounds are `frequency` hours long; the reading is
 * taken at a seeded minute inside the round, so it is stable until the next round and never in the
 * future. When the current round's reading has not happened yet, the previous round's is returned.
 *
 * @param {object} patient
 * @param {number} [now]
 * @param {string|null} [departmentId] intensive care patients run sicker
 * @returns {{ vitals: object, observedAt: string, dueAt: string, frequencyHours: number,
 *   score: number, risk: string, points: object, previousScore: number }}
 */
export const observationsFor = (patient, now = Date.now(), departmentId = null) => {
  const severity = severityFor(patient, departmentId);
  const frequencyHours = OBS_FREQUENCY_HOURS[severity];
  const roundMs = frequencyHours * HOUR_MS;
  const readingAt = (round) => {
    const rnd = seededRandom(`${patient.id}:obs:${frequencyHours}:${round}`);
    const late = rnd.bool(0.12) ? rnd.int(20, 50) : 0;
    return {
      rnd,
      at: round * roundMs + Math.round(rnd.float(0.05, 0.75) * roundMs) + late * MINUTE_MS,
    };
  };

  let round = Math.floor(now / roundMs);
  let reading = readingAt(round);
  if (reading.at > now) {
    round -= 1;
    reading = readingAt(round);
  }
  const vitals = generateVitals(reading.rnd, severity);
  const previous = generateVitals(readingAt(round - 1).rnd, severity);
  const result = scoreNews2(vitals);
  return {
    vitals,
    observedAt: new Date(reading.at).toISOString(),
    dueAt: new Date(reading.at + roundMs).toISOString(),
    frequencyHours,
    ...result,
    previousScore: scoreNews2(previous).score,
  };
};

// ---------------------------------------------------------------------------------------------
// Infection control
// ---------------------------------------------------------------------------------------------
const ISOLATION_PROFILES = [
  ['contact', 'MRSA colonisation', 4],
  ['contact', 'Clostridioides difficile', 2],
  ['contact', 'CRE screening positive', 1],
  ['droplet', 'Influenza A', 2.5],
  ['droplet', 'RSV', 1],
  ['airborne', 'Pulmonary TB (rule out)', 1],
  ['airborne', 'COVID-19', 1.5],
  ['protective', 'Neutropenia', 1],
];

/** Isolation precautions for an admission (stable for the whole stay), or `null`. */
export const isolationFor = (admission, now = Date.now()) => {
  const rnd = seededRandom(`${admission.patientId}:isolation:${admission.id}`);
  const isolated = admission.departmentId === 'DEP-07' ? rnd.bool(0.22) : rnd.bool(0.09);
  if (!isolated) return null;
  const [precaution, organism] = rnd.weighted(
    ISOLATION_PROFILES.map(([type, name, weight]) => [[type, name], weight]),
  );
  const admittedMs = new Date(admission.admittedAt).getTime();
  const since = Math.min(now - 30 * MINUTE_MS, admittedMs + rnd.float(1, 30) * HOUR_MS);
  return { precaution, organism, since: new Date(Math.max(admittedMs, since)).toISOString() };
};

// ---------------------------------------------------------------------------------------------
// Inpatients
// ---------------------------------------------------------------------------------------------
const patientIndex = () => new Map(db.patients.map((patient) => [patient.id, patient]));

/** Active admissions joined with their patient record. */
export const activeInpatients = () => {
  const patients = patientIndex();
  return db.admissions
    .filter((admission) => admission.status === ADMISSION_STATUS.ADMITTED)
    .map((admission) => ({
      admission,
      patient: patients.get(admission.patientId) ?? {
        id: admission.patientId,
        name: admission.patientName,
        age: admission.patientAge,
        gender: admission.patientGender,
        status: PATIENT_STATUS.ADMITTED,
        allergies: [],
      },
    }));
};

const within = (iso, fromMs, toMs = Date.now()) => {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return time >= fromMs && time <= toMs;
};

const round1 = (value) => Math.round(value * 10) / 10;

// ---------------------------------------------------------------------------------------------
// Widgets
// ---------------------------------------------------------------------------------------------
/** NEWS2 is validated for adults only; children are scored with PEWS on the paediatric ward. */
const NEWS2_MIN_AGE = 16;

const buildEarlyWarning = (inpatients) =>
  inpatients
    .filter(({ obs, patient }) => obs.score > 0 && (patient.age ?? NEWS2_MIN_AGE) >= NEWS2_MIN_AGE)
    .sort((a, b) => b.obs.score - a.obs.score || a.patient.name.localeCompare(b.patient.name))
    .slice(0, 12)
    .map(({ admission, patient, obs }) => ({
      id: admission.id,
      patientId: patient.id,
      patientName: patient.name,
      age: patient.age,
      gender: patient.gender,
      bedNumber: admission.bedNumber,
      ward: admission.ward,
      departmentName: admission.departmentName,
      diagnosis: admission.diagnosis,
      score: obs.score,
      previousScore: obs.previousScore,
      risk: obs.risk,
      points: obs.points,
      vitals: obs.vitals,
      observedAt: obs.observedAt,
    }));

const buildCriticalLabs = (now) => {
  const inpatientIds = new Set(
    db.admissions
      .filter((admission) => admission.status === ADMISSION_STATUS.ADMITTED)
      .map((admission) => admission.patientId),
  );
  return db.labOrders
    .filter(
      (order) =>
        order.status === LAB_STATUS.CRITICAL && within(order.completedAt, now - 7 * DAY_MS, now),
    )
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .slice(0, 8)
    .map((order) => {
      const critical =
        order.results?.find((result) => result.flag === 'critical') ?? order.results?.[0];
      return {
        id: order.id,
        patientId: order.patientId,
        patientName: order.patientName,
        inpatient: inpatientIds.has(order.patientId),
        testName: order.testName,
        parameter: critical?.name ?? order.testName,
        value: critical?.value ?? null,
        unit: critical?.unit ?? '',
        low: critical?.low ?? null,
        high: critical?.high ?? null,
        direction: critical && critical.value < critical.low ? 'low' : 'high',
        resultedAt: order.completedAt,
        doctorName: order.doctorName,
        priority: order.priority,
        // Results older than 12 hours have been acknowledged by the ward team.
        acknowledged: now - new Date(order.completedAt).getTime() > 12 * HOUR_MS,
      };
    });
};

const buildAdmissionsByDepartment = (now) => {
  const from = now - 30 * DAY_MS;
  const byDepartment = new Map(
    db.departments
      .filter((department) => department.totalBeds > 0)
      .map((department) => [
        department.id,
        { department: department.name, emergency: 0, elective: 0, transfer: 0 },
      ]),
  );
  db.admissions
    .filter((admission) => within(admission.admittedAt, from, now))
    .forEach((admission) => {
      const row = byDepartment.get(admission.departmentId);
      if (row && row[admission.admissionType] !== undefined) row[admission.admissionType] += 1;
    });
  return [...byDepartment.values()].sort(
    (a, b) =>
      b.emergency + b.elective + b.transfer - (a.emergency + a.elective + a.transfer) ||
      a.department.localeCompare(b.department),
  );
};

const buildTopDiagnoses = (inpatients, limit = 5) => {
  const counts = new Map();
  inpatients.forEach(({ admission }) => {
    const name = admission.diagnosis ?? 'Undiagnosed';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const sorted = [...counts.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const top = sorted.slice(0, limit);
  const other = sorted.slice(limit).reduce((sum, item) => sum + item.value, 0);
  return other ? [...top, { name: 'Other', value: other }] : top;
};

const buildIsolation = (inpatients) =>
  inpatients
    .filter(({ isolation }) => isolation)
    .sort((a, b) => new Date(b.isolation.since) - new Date(a.isolation.since))
    .map(({ admission, patient, isolation }) => ({
      id: admission.id,
      patientId: patient.id,
      patientName: patient.name,
      bedNumber: admission.bedNumber,
      ward: admission.ward,
      ...isolation,
    }));

const buildActivity = (inpatients, criticalLabs, now) => {
  const from = now - DAY_MS;
  const events = [];

  db.admissions.forEach((admission) => {
    if (within(admission.admittedAt, from, now)) {
      events.push({
        id: `adm-${admission.id}`,
        type: 'admission',
        title: `${admission.patientName} admitted`,
        description: `${admission.departmentName} · ${admission.bedNumber} · ${admission.reason}`,
        at: admission.admittedAt,
        patientId: admission.patientId,
      });
    }
    if (within(admission.dischargedAt, from, now)) {
      events.push({
        id: `dis-${admission.id}`,
        type: 'discharge',
        title: `${admission.patientName} discharged`,
        description: `${admission.departmentName} · ${admission.diagnosis}`,
        at: admission.dischargedAt,
        patientId: admission.patientId,
      });
    }
  });

  (db.admissionTransfers ?? [])
    .filter((transfer) => within(transfer.transferredAt, now - 2 * DAY_MS, now))
    .forEach((transfer) =>
      events.push({
        id: `trf-${transfer.id}`,
        type: 'transfer',
        title: `${transfer.patientName} transferred`,
        description: `${transfer.fromDepartmentName} → ${transfer.toDepartmentName} · ${transfer.reason}`,
        at: transfer.transferredAt,
        patientId: transfer.patientId,
      }),
    );

  criticalLabs
    .filter((lab) => within(lab.resultedAt, from, now))
    .forEach((lab) =>
      events.push({
        id: `lab-${lab.id}`,
        type: 'lab',
        title: `Critical ${lab.parameter} for ${lab.patientName}`,
        description: `${lab.testName} · ${lab.value} ${lab.unit}`.trim(),
        at: lab.resultedAt,
        patientId: lab.patientId,
      }),
    );

  inpatients
    .filter(({ obs }) => obs.risk === 'high')
    .forEach(({ admission, patient, obs }) =>
      events.push({
        id: `ews-${admission.id}`,
        type: 'escalation',
        title: `NEWS2 ${obs.score} for ${patient.name}`,
        description: `${admission.bedNumber} · escalated to the critical care outreach team`,
        at: obs.observedAt,
        patientId: patient.id,
      }),
    );

  return events.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12);
};

/** @param {URLSearchParams} searchParams */
// eslint-disable-next-line no-unused-vars
export const buildClinicalDashboard = (searchParams, user) => {
  const now = Date.now();
  const todayStart = startOfToday(now);
  const inpatients = activeInpatients().map((entry) => ({
    ...entry,
    obs: observationsFor(entry.patient, now, entry.admission.departmentId),
    isolation: isolationFor(entry.admission, now),
  }));

  const recentDischarges = db.admissions.filter((admission) =>
    within(admission.dischargedAt, now - 30 * DAY_MS, now),
  );
  const avgLengthOfStay = recentDischarges.length
    ? round1(
        recentDischarges.reduce((sum, admission) => sum + lengthOfStayDays(admission), 0) /
          recentDischarges.length,
      )
    : 0;
  const pendingLabs = db.labOrders.filter((order) =>
    [LAB_STATUS.PENDING, LAB_STATUS.PROCESSING].includes(order.status),
  );
  const criticalLabs = buildCriticalLabs(now);

  return {
    generatedAt: new Date(now).toISOString(),
    summary: {
      inpatients: inpatients.length,
      admittedToday: db.admissions.filter((a) => within(a.admittedAt, todayStart, now)).length,
      dischargedToday: db.admissions.filter((a) => within(a.dischargedAt, todayStart, now)).length,
      critical: inpatients.filter(({ patient }) => patient.status === PATIENT_STATUS.CRITICAL)
        .length,
      highNews: inpatients.filter(({ obs }) => obs.risk === 'high').length,
      mediumNews: inpatients.filter(({ obs }) => obs.risk === 'medium').length,
      pendingLabs: pendingLabs.length,
      statPendingLabs: pendingLabs.filter((order) => order.priority === 'stat').length,
      unacknowledgedCritical: criticalLabs.filter((lab) => !lab.acknowledged).length,
      avgLengthOfStay,
      dischargesLast30Days: recentDischarges.length,
      isolated: inpatients.filter(({ isolation }) => isolation).length,
    },
    earlyWarning: buildEarlyWarning(inpatients),
    criticalLabs,
    admissionsByDepartment: buildAdmissionsByDepartment(now),
    topDiagnoses: buildTopDiagnoses(inpatients),
    isolation: buildIsolation(inpatients),
    activity: buildActivity(inpatients, criticalLabs, now),
  };
};
