import {
  Activity,
  BellRing,
  Footprints,
  HeartPulse,
  Pill,
  Syringe,
  Thermometer,
  Users,
} from 'lucide-react';
import { buildPath, ROUTES } from '@/constants/routes';
import { formatNumber } from '@/utils/formatCurrency';
import { formatRelativeTime, formatTime } from '@/utils/formatDate';
import { capitalize } from '@/utils/helpers';
import { formatMinutes } from './emergency';

const MINUTE_MS = 60 * 1000;

/** Patient acuity (NEWS2 risk band) -> tile/badge presentation. */
export const ACUITY_META = Object.freeze({
  low: { label: 'Low acuity', short: 'Low', variant: 'success' },
  medium: { label: 'Medium acuity', short: 'Medium', variant: 'warning' },
  high: { label: 'High acuity', short: 'High', variant: 'danger' },
});

export const getAcuityMeta = (acuity) => ACUITY_META[acuity] ?? ACUITY_META.low;

/** Medication administration statuses. */
export const MAR_STATUS_META = Object.freeze({
  due: { label: 'Due', variant: 'warning' },
  given: { label: 'Given', variant: 'success' },
  overdue: { label: 'Overdue', variant: 'danger' },
});

export const MAR_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'due', label: 'Due' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'given', label: 'Given' },
];

const ALERT_META = {
  call_bell: { icon: BellRing },
  pain: { icon: HeartPulse },
  bed_exit: { icon: Footprints },
  iv_pump: { icon: Syringe },
  news2: { icon: Activity },
  medication: { icon: Pill },
};

const PRIORITY_TONE = { high: 'danger', medium: 'warning', low: 'info' };
export const PRIORITY_META = Object.freeze({
  high: { label: 'High', variant: 'danger' },
  medium: { label: 'Medium', variant: 'warning' },
  low: { label: 'Low', variant: 'info' },
});

const patientPath = (patientId) =>
  patientId ? buildPath(ROUTES.PATIENT_DETAILS, { id: patientId }) : undefined;

/**
 * Overlay locally recorded administrations (optimistic "Mark given") on the MAR.
 * @param {Array<object>} medications API rows
 * @param {Record<string, { givenAt: string, givenBy: string }>} administered by dose id
 */
export const applyAdministrations = (medications = [], administered = {}) =>
  medications.map((dose) =>
    administered[dose.id] && dose.status !== 'given'
      ? { ...dose, status: 'given', ...administered[dose.id], recordedLocally: true }
      : dose,
  );

/** Due-in-next-hour / overdue counts (recomputed client-side so local actions update KPIs). */
export const summarizeMar = (medications = [], now = Date.now()) => ({
  dueNextHour: medications.filter((dose) => {
    const at = new Date(dose.scheduledAt).getTime();
    return dose.status === 'due' && at >= now - 30 * MINUTE_MS && at <= now + 60 * MINUTE_MS;
  }).length,
  overdue: medications.filter((dose) => dose.status === 'overdue').length,
});

export const buildNurseKpis = (summary, marSummary) => {
  if (!summary) return [];
  const occupancy = summary.capacity ? Math.round((summary.patients / summary.capacity) * 100) : 0;
  return [
    {
      key: 'patients',
      title: 'Patients on Ward',
      value: `${formatNumber(summary.patients)} / ${formatNumber(summary.capacity)}`,
      description: `${occupancy}% bed occupancy`,
      icon: Users,
      tone: 'primary',
    },
    {
      key: 'highAcuity',
      title: 'High Acuity',
      value: formatNumber(summary.highAcuity),
      description: `${summary.mediumAcuity} medium · ${summary.fallRisk} fall risk`,
      icon: HeartPulse,
      tone: 'danger',
    },
    {
      key: 'medsDue',
      title: 'Meds Due Next Hour',
      value: formatNumber(marSummary.dueNextHour),
      description: `${marSummary.overdue} overdue`,
      icon: Pill,
      tone: marSummary.overdue ? 'warning' : 'accent',
    },
    {
      key: 'vitalsOverdue',
      title: 'Vitals Overdue',
      value: formatNumber(summary.vitalsOverdue),
      description: `${summary.isolation} patients in isolation`,
      icon: Thermometer,
      tone: summary.vitalsOverdue ? 'warning' : 'success',
    },
  ];
};

/**
 * Urgency order for the MAR: overdue, then due (soonest first), then given (latest first).
 * Doses marked given on this screen keep their place so rows don't jump under the cursor.
 */
const MAR_PRIORITY = { overdue: 0, due: 1, given: 2 };
const sortMarDoses = (medications) =>
  [...medications].sort((a, b) => {
    const rank = (dose) =>
      dose.recordedLocally ? MAR_PRIORITY.due : (MAR_PRIORITY[dose.status] ?? 1);
    const byRank = rank(a) - rank(b);
    if (byRank) return byRank;
    const byTime = new Date(a.scheduledAt) - new Date(b.scheduledAt);
    return rank(a) === MAR_PRIORITY.given ? -byTime : byTime;
  });

export const toMarRows = (medications = [], now = Date.now()) =>
  sortMarDoses(medications).map((dose) => {
    const scheduledMs = new Date(dose.scheduledAt).getTime();
    const minutes = Math.round((scheduledMs - now) / MINUTE_MS);
    let timing;
    if (dose.status === 'given') timing = `Given ${formatTime(dose.givenAt)}`;
    else if (dose.status === 'overdue') timing = `${formatMinutes(-minutes)} late`;
    else timing = minutes > 0 ? `in ${formatMinutes(minutes)}` : 'now';
    return {
      ...dose,
      time: formatTime(dose.scheduledAt),
      timing,
      statusMeta: MAR_STATUS_META[dose.status] ?? MAR_STATUS_META.due,
      canAdminister: dose.status !== 'given',
      to: patientPath(dose.patientId),
    };
  });

export const filterMar = (rows, key) =>
  key === 'all' ? rows : rows.filter((row) => row.status === key);

export const marFilterTabs = (rows = []) =>
  MAR_FILTERS.map((filter) => ({ ...filter, count: filterMar(rows, filter.key).length }));

export const toVitalsDueItems = (rows = []) =>
  rows.map((row) => ({
    ...row,
    acuity: getAcuityMeta(row.risk),
    dueLabel: row.overdue
      ? `Overdue ${formatMinutes(row.overdueMinutes)}`
      : `Due ${formatTime(row.dueAt)}`,
    lastLabel: `Last ${formatRelativeTime(row.lastObservedAt)} · every ${row.frequencyHours}h`,
    to: patientPath(row.patientId),
  }));

/** Bed tiles: occupied beds carry patient + flags; empty beds show their bed status. */
export const toBedTiles = (beds = []) =>
  beds.map((bed) => {
    if (!bed.patient) return { ...bed, empty: true };
    const { patient } = bed;
    const flags = [];
    if (patient.fallRisk) flags.push({ key: 'fall', label: 'Fall risk', tone: 'warning' });
    if (patient.isolation) {
      flags.push({
        key: 'isolation',
        label: `${capitalize(patient.isolation)} isolation`,
        tone: 'purple',
      });
    }
    if (patient.allergies?.length) {
      flags.push({
        key: 'allergy',
        label: `Allergy: ${patient.allergies.join(', ')}`,
        tone: 'danger',
      });
    }
    return {
      ...bed,
      empty: false,
      acuity: getAcuityMeta(patient.acuity),
      demographics: `${patient.age} ${patient.gender ? capitalize(patient.gender[0]) : ''}`.trim(),
      flags,
      to: patientPath(patient.id),
    };
  });

export const ACUITY_FILTERS = [
  { key: 'all', label: 'All beds' },
  { key: 'high', label: 'High' },
  { key: 'medium', label: 'Medium' },
  { key: 'flagged', label: 'Flagged' },
];

export const filterBedTiles = (tiles, key) => {
  if (key === 'all') return tiles;
  if (key === 'flagged') return tiles.filter((tile) => !tile.empty && tile.flags.length);
  return tiles.filter((tile) => !tile.empty && tile.patient.acuity === key);
};

export const toAlertItems = (alerts = [], acknowledgedIds = []) =>
  alerts.map((alert) => {
    const acknowledged = alert.status === 'acknowledged' || acknowledgedIds.includes(alert.id);
    return {
      id: alert.id,
      title: alert.title,
      subtitle: `${alert.bedNumber} · ${alert.patientName}`,
      meta: formatRelativeTime(alert.createdAt),
      icon: (ALERT_META[alert.type] ?? { icon: BellRing }).icon,
      tone: acknowledged ? 'neutral' : PRIORITY_TONE[alert.priority],
      priority: PRIORITY_META[alert.priority] ?? PRIORITY_META.low,
      acknowledged,
    };
  });

export const toTaskItems = (tasks = [], toggled = {}) => {
  const items = tasks.map((task) => ({
    ...task,
    done: toggled[task.id] ?? task.done,
    due: formatTime(task.dueAt),
  }));
  return { items, completed: items.filter((task) => task.done).length, total: items.length };
};

export const toHandoverItems = (notes = []) =>
  notes.map((note) => ({
    ...note,
    priorityMeta: PRIORITY_META[note.priority] ?? PRIORITY_META.low,
    written: `${note.author} · ${formatTime(note.at)}`,
    to: patientPath(note.patientId),
  }));

export const shiftLabel = (shift) =>
  shift ? `${shift.label} · ${formatTime(shift.startsAt)}–${formatTime(shift.endsAt)}` : '';
