import { ROLES } from '@/constants/roles';
import { BED_STATUS, STAFF_STATUS } from '@/constants/status';
import { db } from '../../db';
import { WARDS } from '../departments';
import '../pharmacy';
import { staff } from '../staff';
import {
  activeInpatients,
  dayKey,
  isolationFor,
  observationsFor,
  seededRandom,
  startOfToday,
} from './clinical';

/**
 * Nurse station dashboard (`GET /dashboards/nurse-station?ward=icu`).
 *
 * Ward census comes from `db.beds` + active admissions; observations and isolation reuse the
 * clinical dashboard helpers so both screens agree. The medication administration record (MAR),
 * nurse calls and shift checklist are seeded per patient/ward and time slot so they are stable
 * between refreshes.
 */

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/** The emergency department has its own board, so it is not offered as a nursing ward here. */
const wardOptions = () => {
  const seen = new Map();
  db.beds.forEach((bed) => {
    if (bed.wardKey && !seen.has(bed.wardKey)) seen.set(bed.wardKey, bed.ward);
  });
  const order = WARDS.map((ward) => ward.key);
  return [...seen.entries()]
    .filter(([key]) => key !== 'emergency')
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => {
      const ai = order.indexOf(a.key);
      const bi = order.indexOf(b.key);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi) || a.name.localeCompare(b.name);
    });
};

// ---------------------------------------------------------------------------------------------
// Shift
// ---------------------------------------------------------------------------------------------
const SHIFTS = [
  { key: 'morning', label: 'Day shift', start: 7, end: 15 },
  { key: 'evening', label: 'Evening shift', start: 15, end: 23 },
  { key: 'night', label: 'Night shift', start: 23, end: 31 },
];

const currentShift = (now) => {
  const hour = new Date(now).getHours();
  const shift =
    SHIFTS.find((item) => hour >= item.start && hour < item.end) ??
    SHIFTS[2]; /* 00:00-07:00 belongs to the night shift that started yesterday */
  const base = startOfToday(now) - (hour < 7 ? 24 * HOUR_MS : 0);
  return {
    ...shift,
    startMs: base + shift.start * HOUR_MS,
    endMs: base + shift.end * HOUR_MS,
  };
};

const nursesFor = (departmentId, shiftKey) => {
  const ward = staff.filter(
    (member) =>
      member.role === ROLES.NURSE &&
      member.departmentId === departmentId &&
      member.status === STAFF_STATUS.ACTIVE,
  );
  const onShift = ward.filter((member) => member.shift === shiftKey);
  if (onShift.length >= 2) return onShift;
  const pool = staff.filter(
    (member) => member.role === ROLES.NURSE && member.status === STAFF_STATUS.ACTIVE,
  );
  return [...onShift, ...ward, ...pool].filter(
    (member, index, list) => list.findIndex((item) => item.id === member.id) === index,
  );
};

// ---------------------------------------------------------------------------------------------
// Medication administration record
// ---------------------------------------------------------------------------------------------
const FREQUENCIES = [
  { label: 'Once daily', hours: null, weight: 3 },
  { label: 'Twice daily', hours: [8, 20], weight: 2.5 },
  { label: 'Three times daily', hours: [9, 13, 17], weight: 2 },
  { label: 'Four times daily', hours: [8, 12, 16, 20], weight: 1.5 },
  { label: 'Every 8 hours', hours: [6, 14, 22], weight: 2 },
  { label: 'Every 6 hours', hours: [0, 6, 12, 18], weight: 1.5 },
  { label: 'Every 4 hours', hours: [2, 6, 10, 14, 18, 22], weight: 1 },
];
const ONCE_DAILY_HOURS = [8, 9, 10, 11, 13, 15, 17, 18, 21, 22];

const ROUTES_BY_FORM = {
  Tablet: 'PO',
  Capsule: 'PO',
  Syrup: 'PO',
  Injection: 'IV',
  Inhaler: 'INH',
  Ointment: 'TOP',
  Drops: 'Eye',
};

const SUBCUTANEOUS = ['Insulin Glargine', 'Insulin Regular', 'Heparin Sodium'];
const HIGH_ALERT = [
  'Morphine',
  'Heparin Sodium',
  'Insulin Glargine',
  'Insulin Regular',
  'Propofol',
];
const WARD_MEDICATION_CATEGORIES = [
  'Antibiotic',
  'Analgesic',
  'Cardiovascular',
  'Antidiabetic',
  'Respiratory',
  'Gastrointestinal',
  'Neurology',
  'IV Fluid',
];

const routeFor = (medicine) =>
  SUBCUTANEOUS.includes(medicine.genericName) ? 'SC' : (ROUTES_BY_FORM[medicine.form] ?? 'PO');

const medicationOrders = (patientId, now) => {
  const rnd = seededRandom(`${patientId}:mar:${dayKey(now)}`);
  const formulary = (db.medicines ?? []).filter((medicine) =>
    WARD_MEDICATION_CATEGORIES.includes(medicine.category),
  );
  return rnd.sample(formulary, rnd.int(2, 3)).map((medicine) => {
    const frequency = rnd.weighted(FREQUENCIES.map((item) => [item, item.weight]));
    return {
      medicine,
      frequency: frequency.hours
        ? frequency
        : { ...frequency, hours: [rnd.pick(ONCE_DAILY_HOURS)] },
    };
  });
};

const buildMar = (census, nurses, now) => {
  const windowStart = now - 3 * HOUR_MS;
  const windowEnd = now + 4 * HOUR_MS;
  const todayStart = startOfToday(now);
  const doses = [];

  census.forEach(({ bed, patient }) => {
    medicationOrders(patient.id, now).forEach(({ medicine, frequency }) => {
      [-1, 0, 1].forEach((dayOffset) => {
        frequency.hours.forEach((hour) => {
          const scheduledMs = todayStart + dayOffset * 24 * HOUR_MS + hour * HOUR_MS;
          if (scheduledMs < windowStart || scheduledMs > windowEnd) return;
          const id = `MAR-${patient.id}-${medicine.id}-${scheduledMs}`;
          const rnd = seededRandom(id);
          let status = 'due';
          let givenAt = null;
          let givenBy = null;
          if (scheduledMs <= now - 30 * MINUTE_MS) {
            const given = rnd.bool(0.9);
            const givenMs = Math.min(now - MINUTE_MS, scheduledMs + rnd.int(-15, 25) * MINUTE_MS);
            if (given) {
              status = 'given';
              givenAt = new Date(givenMs).toISOString();
              givenBy = rnd.pick(nurses)?.name ?? null;
            } else status = 'overdue';
          } else if (scheduledMs <= now && rnd.bool(0.4)) {
            status = 'given';
            givenAt = new Date(Math.min(now - MINUTE_MS, scheduledMs)).toISOString();
            givenBy = rnd.pick(nurses)?.name ?? null;
          }
          doses.push({
            id,
            scheduledAt: new Date(scheduledMs).toISOString(),
            patientId: patient.id,
            patientName: patient.name,
            bedNumber: bed.number,
            medication: `${medicine.genericName} (${medicine.name})`,
            dose: medicine.strength === '—' ? '1 tablet' : medicine.strength,
            route: routeFor(medicine),
            frequency: frequency.label,
            highAlert: HIGH_ALERT.includes(medicine.genericName),
            status,
            givenAt,
            givenBy,
          });
        });
      });
    });
  });

  return doses.sort(
    (a, b) =>
      new Date(a.scheduledAt) - new Date(b.scheduledAt) || a.bedNumber.localeCompare(b.bedNumber),
  );
};

// ---------------------------------------------------------------------------------------------
// Alerts, tasks and handover
// ---------------------------------------------------------------------------------------------
const CALL_TYPES = [
  ['call_bell', 'Call bell', 'low', 5],
  ['call_bell', 'Bathroom assistance', 'medium', 2],
  ['pain', 'Pain - requesting analgesia', 'medium', 2],
  ['bed_exit', 'Bed exit alarm', 'high', 1],
  ['iv_pump', 'IV pump occlusion alarm', 'medium', 1.5],
];

const buildAlerts = (ward, census, overdueDoses, now) => {
  const slot = Math.floor(now / (30 * MINUTE_MS));
  const rnd = seededRandom(`${ward.key}:calls:${slot}`);
  const slotStart = slot * 30 * MINUTE_MS;
  const alerts = [];

  if (census.length) {
    rnd
      .sample(census, Math.min(census.length, rnd.int(2, 4)))
      .forEach(({ bed, patient }, index) => {
        const [type, title, priority] = rnd.weighted(
          CALL_TYPES.map(([key, label, level, weight]) => [[key, label, level], weight]),
        );
        const createdMs = Math.min(now - MINUTE_MS, slotStart - rnd.int(0, 25) * MINUTE_MS);
        alerts.push({
          id: `CALL-${ward.key}-${slot}-${index}`,
          type,
          title,
          priority,
          bedNumber: bed.number,
          patientId: patient.id,
          patientName: patient.name,
          createdAt: new Date(createdMs).toISOString(),
          status: rnd.bool(0.35) ? 'acknowledged' : 'open',
        });
      });
  }

  census
    .filter(({ obs }) => obs.risk === 'high')
    .forEach(({ bed, patient, obs }) =>
      alerts.push({
        id: `EWS-${patient.id}`,
        type: 'news2',
        title: `NEWS2 ${obs.score} - urgent clinical review`,
        priority: 'high',
        bedNumber: bed.number,
        patientId: patient.id,
        patientName: patient.name,
        createdAt: obs.observedAt,
        status: 'open',
      }),
    );

  overdueDoses.slice(0, 3).forEach((dose) =>
    alerts.push({
      id: `MEDS-${dose.id}`,
      type: 'medication',
      title: `Overdue: ${dose.medication.split(' (')[0]} ${dose.dose}`,
      priority: dose.highAlert ? 'high' : 'medium',
      bedNumber: dose.bedNumber,
      patientId: dose.patientId,
      patientName: dose.patientName,
      createdAt: new Date(new Date(dose.scheduledAt).getTime() + 30 * MINUTE_MS).toISOString(),
      status: 'open',
    }),
  );

  const rank = { high: 0, medium: 1, low: 2 };
  return alerts.sort(
    (a, b) =>
      (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) ||
      rank[a.priority] - rank[b.priority] ||
      new Date(b.createdAt) - new Date(a.createdAt),
  );
};

const SHIFT_TASKS = [
  ['Safety huddle with the ward team', 'safety', 0.25],
  ['Controlled drugs count and register check', 'medication', 0.5],
  ['Resuscitation trolley daily check', 'safety', 1],
  ['Fall risk reassessment for patients over 65', 'assessment', 2],
  ['Pressure area care round', 'assessment', 3],
  ['Fluid balance charts reviewed and totalled', 'assessment', 4],
  ['Discharge medications sent to pharmacy', 'discharge', 5],
  ['Update patient whiteboard and handover sheet', 'handover', 7.5],
];

const buildTasks = (ward, shift, now) => {
  const rnd = seededRandom(`${ward.key}:tasks:${shift.startMs}`);
  return SHIFT_TASKS.map(([label, category, offsetHours], index) => {
    const dueMs = shift.startMs + offsetHours * HOUR_MS;
    return {
      id: `TASK-${ward.key}-${index + 1}`,
      label,
      category,
      dueAt: new Date(dueMs).toISOString(),
      done: dueMs < now && rnd.bool(0.85),
    };
  });
};

const handoverNote = ({ admission, obs, isolation, patient }) => {
  const parts = [
    `Admitted with ${admission.reason.toLowerCase()} - working diagnosis ${admission.diagnosis}.`,
    `Latest NEWS2 ${obs.score} (HR ${obs.vitals.heartRate}, BP ${obs.vitals.systolic}/${obs.vitals.diastolic}, SpO2 ${obs.vitals.spo2}%${obs.vitals.onOxygen ? ' on O2' : ''}).`,
  ];
  if (obs.risk === 'high') parts.push('Escalated to the medical team; hourly observations.');
  else if (obs.risk === 'medium') parts.push('Observations increased to 2-hourly.');
  if (isolation) {
    const precaution = isolation.precaution[0].toUpperCase() + isolation.precaution.slice(1);
    parts.push(`${precaution} precautions - ${isolation.organism}.`);
  }
  if (patient.allergies?.length) parts.push(`Allergies: ${patient.allergies.join(', ')}.`);
  return parts.join(' ');
};

const buildHandover = (census, shift, outgoing) => {
  const rank = { high: 0, medium: 1, low: 2 };
  return census
    .filter(({ obs, isolation }) => obs.risk !== 'low' || isolation)
    .sort((a, b) => rank[a.obs.risk] - rank[b.obs.risk] || b.obs.score - a.obs.score)
    .slice(0, 5)
    .map((entry, index) => ({
      id: `HO-${entry.patient.id}`,
      patientId: entry.patient.id,
      patientName: entry.patient.name,
      bedNumber: entry.bed.number,
      priority: entry.obs.risk === 'high' ? 'high' : entry.obs.risk === 'medium' ? 'medium' : 'low',
      note: handoverNote(entry),
      author: outgoing[index % Math.max(outgoing.length, 1)]?.name ?? 'Outgoing nurse',
      at: new Date(shift.startMs - 10 * MINUTE_MS).toISOString(),
    }));
};

// ---------------------------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------------------------
const FALL_RISK_AGE = 70;

/** @param {URLSearchParams} searchParams */
// eslint-disable-next-line no-unused-vars
export const buildNurseStationDashboard = (searchParams, user) => {
  const now = Date.now();
  const wards = wardOptions();
  const requested = searchParams.get('ward');
  const ward = requested ? wards.find((item) => item.key === requested) : wards[0];
  if (!ward) throw { status: 400, message: `Unknown ward "${requested}"` };

  const shift = currentShift(now);
  const wardBeds = db.beds
    .filter((bed) => bed.wardKey === ward.key)
    .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  const departmentId = wardBeds[0]?.departmentId;
  const nurses = nursesFor(departmentId, shift.key);
  const onDuty = nurses.slice(0, Math.max(2, Math.ceil(wardBeds.length / 6)));
  const previousShift = SHIFTS[(SHIFTS.findIndex((item) => item.key === shift.key) + 2) % 3];
  const outgoing = nursesFor(departmentId, previousShift.key).filter(
    (member) => !onDuty.some((nurse) => nurse.id === member.id),
  );

  const admissionsByBed = new Map(
    activeInpatients().map((entry) => [entry.admission.bedId, entry]),
  );
  const census = wardBeds
    .filter((bed) => admissionsByBed.has(bed.id))
    .map((bed) => {
      const { admission, patient } = admissionsByBed.get(bed.id);
      const rnd = seededRandom(`${patient.id}:falls:${admission.id}`);
      return {
        bed,
        admission,
        patient,
        obs: observationsFor(patient, now, admission.departmentId),
        isolation: isolationFor(admission, now),
        fallRisk: patient.age >= FALL_RISK_AGE || rnd.bool(0.12),
      };
    });

  const assignedNurse = (index) => onDuty[index % Math.max(onDuty.length, 1)]?.name ?? null;
  const censusByBed = new Map(census.map((entry, index) => [entry.bed.id, { ...entry, index }]));

  const beds = wardBeds.map((bed) => {
    const entry = censusByBed.get(bed.id);
    if (!entry) return { id: bed.id, bedNumber: bed.number, status: bed.status, patient: null };
    const { patient, admission, obs, isolation, fallRisk, index } = entry;
    return {
      id: bed.id,
      bedNumber: bed.number,
      status: BED_STATUS.OCCUPIED,
      patient: {
        id: patient.id,
        name: patient.name,
        age: patient.age,
        gender: patient.gender,
        diagnosis: admission.diagnosis,
        admittedAt: admission.admittedAt,
        news2: obs.score,
        acuity: obs.risk,
        fallRisk,
        isolation: isolation?.precaution ?? null,
        allergies: patient.allergies ?? [],
        nurseName: assignedNurse(index),
      },
    };
  });

  const medications = buildMar(census, onDuty, now);
  const overdueDoses = medications.filter((dose) => dose.status === 'overdue');
  const vitalsDue = census
    .map(({ bed, patient, obs }) => {
      const overdueMinutes = Math.round((now - new Date(obs.dueAt).getTime()) / MINUTE_MS);
      return {
        id: `VS-${patient.id}`,
        patientId: patient.id,
        patientName: patient.name,
        bedNumber: bed.number,
        lastObservedAt: obs.observedAt,
        dueAt: obs.dueAt,
        frequencyHours: obs.frequencyHours,
        news2: obs.score,
        risk: obs.risk,
        overdue: overdueMinutes > 0,
        overdueMinutes: Math.max(0, overdueMinutes),
      };
    })
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));

  return {
    generatedAt: new Date(now).toISOString(),
    ward,
    wards,
    shift: {
      key: shift.key,
      label: shift.label,
      startsAt: new Date(shift.startMs).toISOString(),
      endsAt: new Date(shift.endMs).toISOString(),
      chargeNurse:
        onDuty.find((nurse) => nurse.designation === 'Charge Nurse')?.name ??
        onDuty[0]?.name ??
        null,
      nurses: onDuty.map((nurse) => ({
        id: nurse.id,
        name: nurse.name,
        designation: nurse.designation,
      })),
    },
    summary: {
      patients: census.length,
      capacity: wardBeds.length,
      highAcuity: census.filter(({ obs }) => obs.risk === 'high').length,
      mediumAcuity: census.filter(({ obs }) => obs.risk === 'medium').length,
      medsDueNextHour: medications.filter((dose) => {
        const at = new Date(dose.scheduledAt).getTime();
        return dose.status === 'due' && at >= now - 30 * MINUTE_MS && at <= now + HOUR_MS;
      }).length,
      medsOverdue: overdueDoses.length,
      vitalsOverdue: vitalsDue.filter((item) => item.overdue).length,
      fallRisk: census.filter(({ fallRisk }) => fallRisk).length,
      isolation: census.filter(({ isolation }) => isolation).length,
    },
    beds,
    medications,
    vitalsDue,
    alerts: buildAlerts(ward, census, overdueDoses, now),
    tasks: buildTasks(ward, shift, now),
    handover: buildHandover(census, shift, outgoing),
  };
};
