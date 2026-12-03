import { ADMISSION_STATUS, BED_STATUS, PATIENT_STATUS } from '@/constants/status';
import { hashString } from '@/utils/helpers';
import { db } from '../../db';
import { createRandom } from '../../random';
import { WARDS } from '../departments';
// Side effect: registers db.admissions / db.admissionTransfers.
import '../admissions';

/**
 * Bed Management dashboard - capacity command centre.
 *
 * Bed counts come straight from `db.beds` and discharges from `db.admissions`, so every number
 * matches the Beds and Admissions pages. Things the mock API does not model (the admission
 * queue, housekeeping timers, forecast) are seeded per entity id so they stay stable between
 * requests while still ageing in real time.
 */
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const CAPACITY_ALERT_THRESHOLD = 90;
const CRITICAL_THRESHOLD = 95;
const TREND_DAYS = 7;
const FORECAST_DAYS = 3;

/** Housekeeping turnover targets (minutes) per ward. */
const TURNOVER_TARGET_MINUTES = { icu: 60, emergency: 30 };
const DEFAULT_TURNOVER_TARGET = 45;

const ACTIVE_PATIENT_STATUSES = [
  PATIENT_STATUS.ADMITTED,
  PATIENT_STATUS.CRITICAL,
  PATIENT_STATUS.UNDER_OBSERVATION,
];

const seeded = (key) => createRandom(Math.abs(hashString(String(key))));
const percent = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : 0);
const minutesBetween = (from, to) => Math.max(0, Math.round((to - from) / MINUTE_MS));
const targetFor = (wardKey) => TURNOVER_TARGET_MINUTES[wardKey] ?? DEFAULT_TURNOVER_TARGET;

const startOfToday = (now) => {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

// ---------- Wards ----------
/** Wards in the canonical WARDS order, followed by any other department with beds. */
const wardOrder = () => {
  const keys = WARDS.map((ward) => ward.key);
  db.beds.forEach((bed) => {
    if (!keys.includes(bed.wardKey)) keys.push(bed.wardKey);
  });
  return keys;
};

const buildWards = () =>
  wardOrder()
    .map((key) => {
      const beds = db.beds.filter((bed) => bed.wardKey === key);
      if (!beds.length) return null;
      const count = (status) => beds.filter((bed) => bed.status === status).length;
      const occupied = count(BED_STATUS.OCCUPIED);
      return {
        key,
        name: beds[0].ward,
        departmentId: beds[0].departmentId,
        total: beds.length,
        occupied,
        reserved: count(BED_STATUS.RESERVED),
        cleaning: count(BED_STATUS.CLEANING),
        maintenance: count(BED_STATUS.MAINTENANCE),
        available: count(BED_STATUS.AVAILABLE),
        occupancyRate: percent(occupied, beds.length),
      };
    })
    .filter(Boolean);

// ---------- Occupancy trend + forecast ----------
/** Local `YYYY-MM-DD` (UTC slicing would shift the day in non-UTC time zones). */
const dayKey = (time) => {
  const date = new Date(time);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const buildOccupancyTrend = (
  currentRate,
  pendingAdmissions,
  expectedDischarges,
  totalBeds,
  now,
) => {
  const today = startOfToday(now);
  const points = [];
  // Past days drift around today's rate; each day's drift is seeded by its date so it is stable.
  for (let offset = TREND_DAYS - 1; offset >= 0; offset -= 1) {
    const time = today - offset * DAY_MS;
    const rnd = seeded(`occupancy-${dayKey(time)}`);
    const actual =
      offset === 0 ? currentRate : Math.min(99, Math.max(40, currentRate + rnd.float(-6, 5, 1)));
    points.push({
      date: new Date(time).toISOString(),
      actual: Number(actual.toFixed(1)),
      forecast: Number(Math.min(99, Math.max(40, actual + rnd.float(-2.5, 2.5, 1))).toFixed(1)),
    });
  }
  // Net bed demand from the queue vs today's discharges drives the short-range forecast.
  const netChangePerDay = totalBeds
    ? ((pendingAdmissions - expectedDischarges) / totalBeds) * 50
    : 0;
  for (let offset = 1; offset <= FORECAST_DAYS; offset += 1) {
    const time = today + offset * DAY_MS;
    const rnd = seeded(`forecast-${dayKey(time)}`);
    const forecast = currentRate + netChangePerDay * offset + rnd.float(-1.5, 1.5, 1);
    points.push({
      date: new Date(time).toISOString(),
      actual: null,
      forecast: Number(Math.min(100, Math.max(30, forecast)).toFixed(1)),
    });
  }
  return points;
};

// ---------- Admission queue (patients waiting for a bed) ----------
const QUEUE_SIZE = 9;
let queueSeed = null;

const SOURCE_PRIORITY = {
  ed: [
    ['urgent', 5],
    ['high', 3],
  ],
  transfer: [
    ['high', 3],
    ['routine', 2],
  ],
  elective: [
    ['routine', 6],
    ['high', 1],
  ],
};
const PRIORITY_RANK = { urgent: 0, high: 1, routine: 2 };

/** Created once (lazily, after every data module has loaded) so wait times keep ageing. */
const admissionRequests = () => {
  if (queueSeed) return queueSeed;
  const rnd = createRandom(9090);
  const now = Date.now();
  const candidates = db.patients.filter(
    (patient) => !ACTIVE_PATIENT_STATUSES.includes(patient.status),
  );
  const wards = WARDS.filter((ward) => db.beds.some((bed) => bed.wardKey === ward.key));
  queueSeed = rnd.sample(candidates, QUEUE_SIZE).map((patient, index) => {
    const source = rnd.weighted([
      ['ed', 4],
      ['elective', 3],
      ['transfer', 2],
    ]);
    const ward =
      source === 'ed' ? rnd.pick(wards.filter((w) => w.key !== 'pediatrics')) : rnd.pick(wards);
    return {
      id: `BRQ-${4101 + index}`,
      patientId: patient.id,
      patientName: patient.name,
      source,
      requestedWard: ward.name,
      requestedWardKey: ward.key,
      requestedAt: new Date(now - rnd.int(15, 540) * MINUTE_MS).toISOString(),
      priority: rnd.weighted(SOURCE_PRIORITY[source]),
    };
  });
  return queueSeed;
};

const buildAdmissionQueue = () => {
  const activePatientIds = new Set(
    (db.admissions ?? [])
      .filter((admission) => admission.status === ADMISSION_STATUS.ADMITTED)
      .map((admission) => admission.patientId),
  );
  return admissionRequests()
    .filter((request) => !activePatientIds.has(request.patientId))
    .map((request) => {
      const wardBeds = db.beds.filter((bed) => bed.wardKey === request.requestedWardKey);
      return {
        ...request,
        bedsAvailable: wardBeds.filter((bed) => bed.status === BED_STATUS.AVAILABLE).length,
      };
    })
    .sort(
      (a, b) =>
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        new Date(a.requestedAt) - new Date(b.requestedAt),
    );
};

// ---------- Expected discharges today ----------
const DISCHARGE_SHARE = 0.09;

const buildExpectedDischarges = (now) => {
  const today = startOfToday(now);
  return (db.admissions ?? [])
    .filter(
      (admission) =>
        admission.status === ADMISSION_STATUS.ADMITTED &&
        now - new Date(admission.admittedAt).getTime() > DAY_MS,
    )
    .map((admission) => {
      const rnd = seeded(`discharge-${admission.id}`);
      if (rnd.next() >= DISCHARGE_SHARE) return null;
      const expectedAt = today + rnd.int(9, 17) * HOUR_MS + rnd.pick([0, 15, 30, 45]) * MINUTE_MS;
      const plan = rnd.weighted([
        ['ready', 4],
        ['pending', 4],
        ['delayed', 1],
      ]);
      // A pending discharge whose planned time has passed by more than 30 minutes is delayed.
      const readiness = plan === 'pending' && now - expectedAt > 30 * MINUTE_MS ? 'delayed' : plan;
      return {
        id: admission.id,
        patientId: admission.patientId,
        patientName: admission.patientName,
        ward: admission.ward,
        bedId: admission.bedId,
        bedNumber: admission.bedNumber,
        doctorName: admission.doctorName,
        expectedAt: new Date(expectedAt).toISOString(),
        readiness,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.expectedAt) - new Date(b.expectedAt));
};

// ---------- Cleaning & turnover queue ----------
/** bedId -> { requestedAt, startedAt } - first seen time, so timers keep running. */
const cleaningTimers = new Map();

const buildCleaningQueue = (now) => {
  const cleaningBeds = db.beds.filter((bed) => bed.status === BED_STATUS.CLEANING);
  const ids = new Set(cleaningBeds.map((bed) => bed.id));
  // A bed that left housekeeping restarts its timer if it comes back.
  [...cleaningTimers.keys()].forEach((id) => {
    if (!ids.has(id)) cleaningTimers.delete(id);
  });

  return cleaningBeds
    .map((bed) => {
      if (!cleaningTimers.has(bed.id)) {
        const rnd = seeded(`cleaning-${bed.id}`);
        const target = targetFor(bed.wardKey);
        cleaningTimers.set(bed.id, {
          requestedAt: now - rnd.int(4, Math.round(target * 1.5)) * MINUTE_MS,
          started: rnd.bool(0.65),
        });
      }
      const timer = cleaningTimers.get(bed.id);
      const targetMinutes = targetFor(bed.wardKey);
      return {
        bedId: bed.id,
        bedNumber: bed.number,
        ward: bed.ward,
        wardKey: bed.wardKey,
        status: timer.started ? 'cleaning' : 'requested',
        requestedAt: new Date(timer.requestedAt).toISOString(),
        elapsedMinutes: minutesBetween(timer.requestedAt, now),
        targetMinutes,
      };
    })
    .sort((a, b) => b.elapsedMinutes / b.targetMinutes - a.elapsedMinutes / a.targetMinutes);
};

/** Average turnover (vacated -> ready) per ward over the last week, split into its two stages. */
const buildTurnoverByWard = (wards) =>
  wards.map((ward) => {
    const rnd = seeded(`turnover-${ward.key}`);
    const target = targetFor(ward.key);
    const cleaning = Math.round(target * rnd.float(0.55, 0.95));
    return {
      ward: ward.name,
      cleaning,
      waiting: Math.round(target * rnd.float(0.15, 0.6)),
      target,
    };
  });

// ---------- Alerts ----------
const buildAlerts = (wards) =>
  wards
    .filter((ward) => ward.occupancyRate >= CAPACITY_ALERT_THRESHOLD)
    .map((ward) => ({
      wardKey: ward.key,
      ward: ward.name,
      occupancyRate: ward.occupancyRate,
      occupied: ward.occupied,
      total: ward.total,
      available: ward.available,
      severity: ward.occupancyRate >= CRITICAL_THRESHOLD ? 'critical' : 'warning',
    }))
    .sort((a, b) => b.occupancyRate - a.occupancyRate);

/**
 * `GET /dashboards/bed-management` - hospital-wide, so it takes no query params and
 * ignores the `(searchParams, user)` arguments the handler passes.
 */
export const buildBedManagementDashboard = () => {
  const now = Date.now();
  const wards = buildWards();
  const total = db.beds.length;
  const count = (status) => db.beds.filter((bed) => bed.status === status).length;
  const occupied = count(BED_STATUS.OCCUPIED);
  const occupancyRate = percent(occupied, total);

  const admissionQueue = buildAdmissionQueue();
  const expectedDischarges = buildExpectedDischarges(now);
  const occupancyTrend = buildOccupancyTrend(
    occupancyRate,
    admissionQueue.length,
    expectedDischarges.length,
    total,
    now,
  );
  const yesterday = occupancyTrend[TREND_DAYS - 2]?.actual ?? occupancyRate;

  return {
    generatedAt: new Date(now).toISOString(),
    thresholds: { capacityAlert: CAPACITY_ALERT_THRESHOLD, critical: CRITICAL_THRESHOLD },
    summary: {
      totalBeds: total,
      occupied,
      available: count(BED_STATUS.AVAILABLE),
      reserved: count(BED_STATUS.RESERVED),
      cleaning: count(BED_STATUS.CLEANING),
      maintenance: count(BED_STATUS.MAINTENANCE),
      occupancyRate,
      occupancyChange: Number((occupancyRate - yesterday).toFixed(1)),
      pendingAdmissions: admissionQueue.length,
      urgentAdmissions: admissionQueue.filter((request) => request.priority === 'urgent').length,
      expectedDischarges: expectedDischarges.length,
      readyDischarges: expectedDischarges.filter((item) => item.readiness === 'ready').length,
      delayedDischarges: expectedDischarges.filter((item) => item.readiness === 'delayed').length,
    },
    wards,
    occupancyTrend,
    admissionQueue,
    expectedDischarges,
    cleaningQueue: buildCleaningQueue(now),
    turnoverByWard: buildTurnoverByWard(wards),
    alerts: buildAlerts(wards),
  };
};
