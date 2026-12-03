import {
  ArrowLeftRight,
  BedDouble,
  Clock,
  FlaskConical,
  HeartPulse,
  LogOut,
  Siren,
  UserPlus,
} from 'lucide-react';
import { buildPath, ROUTES } from '@/constants/routes';
import { formatNumber } from '@/utils/formatCurrency';
import { formatRelativeTime } from '@/utils/formatDate';
import { capitalize } from '@/utils/helpers';

/** NEWS2 clinical risk bands -> badge presentation (label always shown, never colour alone). */
export const NEWS2_RISK_META = Object.freeze({
  low: { label: 'Low', variant: 'success' },
  medium: { label: 'Medium', variant: 'warning' },
  high: { label: 'High', variant: 'danger' },
});

export const getNews2Meta = (risk) => NEWS2_RISK_META[risk] ?? NEWS2_RISK_META.low;

/** Isolation precaution -> tone used by list icons and badges. */
export const PRECAUTION_META = Object.freeze({
  contact: { label: 'Contact', tone: 'warning' },
  droplet: { label: 'Droplet', tone: 'info' },
  airborne: { label: 'Airborne', tone: 'danger' },
  protective: { label: 'Protective', tone: 'purple' },
});

export const getPrecautionMeta = (precaution) =>
  PRECAUTION_META[precaution] ?? { label: capitalize(precaution ?? 'Isolation'), tone: 'neutral' };

const ACTIVITY_META = {
  admission: { icon: UserPlus, tone: 'primary' },
  discharge: { icon: LogOut, tone: 'success' },
  transfer: { icon: ArrowLeftRight, tone: 'info' },
  lab: { icon: FlaskConical, tone: 'danger' },
  escalation: { icon: Siren, tone: 'danger' },
};

const pluralize = (count, word) => `${formatNumber(count)} ${word}${count === 1 ? '' : 's'}`;

export const patientPath = (patientId) =>
  patientId ? buildPath(ROUTES.PATIENT_DETAILS, { id: patientId }) : undefined;

/** API summary -> KpiGrid items. */
export const buildClinicalKpis = (summary) => {
  if (!summary) return [];
  return [
    {
      key: 'inpatients',
      title: 'Inpatients',
      value: formatNumber(summary.inpatients),
      description: `${summary.admittedToday} admitted · ${summary.dischargedToday} discharged today`,
      icon: BedDouble,
      tone: 'primary',
    },
    {
      key: 'critical',
      title: 'Critical Patients',
      value: formatNumber(summary.critical),
      description: `${pluralize(summary.highNews, 'patient')} with NEWS2 ≥ 7`,
      icon: HeartPulse,
      tone: 'danger',
    },
    {
      key: 'pendingLabs',
      title: 'Pending Lab Results',
      value: formatNumber(summary.pendingLabs),
      description: `${summary.unacknowledgedCritical} critical awaiting acknowledgement`,
      icon: FlaskConical,
      tone: 'warning',
    },
    {
      key: 'alos',
      title: 'Avg Length of Stay',
      value: `${summary.avgLengthOfStay} days`,
      description: `${pluralize(summary.dischargesLast30Days, 'discharge')}, last 30 days`,
      icon: Clock,
      tone: 'purple',
    },
  ];
};

/** NEWS2 parameter points -> display level: 0 normal, 1-2 abnormal, 3 critical. */
export const vitalLevel = (points = 0) => {
  if (points >= 3) return 'critical';
  if (points >= 1) return 'abnormal';
  return 'normal';
};

/** Score movement since the previous set of observations (rising NEWS2 is deterioration). */
export const news2Trend = (score, previousScore) => {
  if (previousScore === undefined || previousScore === null || score === previousScore) {
    return { direction: 'same', label: 'No change since last observation' };
  }
  const delta = score - previousScore;
  return delta > 0
    ? { direction: 'up', label: `Up ${delta} since last observation` }
    : { direction: 'down', label: `Down ${Math.abs(delta)} since last observation` };
};

/**
 * Early-warning API rows -> table rows with pre-formatted vitals.
 * Each vital: `{ value, unit, level }` where level drives styling + the "abnormal" icon/text.
 */
export const toEarlyWarningRows = (rows = []) =>
  rows.map((row) => {
    const { vitals, points } = row;
    return {
      ...row,
      to: patientPath(row.patientId),
      demographics: [row.age, row.gender ? capitalize(row.gender[0]) : null]
        .filter((part) => part !== null && part !== undefined)
        .join(' '),
      location: `${row.bedNumber} · ${row.ward}`,
      trend: news2Trend(row.score, row.previousScore),
      observed: formatRelativeTime(row.observedAt),
      cells: {
        heartRate: { value: vitals.heartRate, unit: 'bpm', level: vitalLevel(points.heartRate) },
        bloodPressure: {
          value: `${vitals.systolic}/${vitals.diastolic}`,
          unit: 'mmHg',
          level: vitalLevel(points.systolic),
        },
        spo2: {
          value: `${vitals.spo2}%`,
          unit: vitals.onOxygen ? 'on O₂' : 'air',
          level: vitalLevel(Math.max(points.spo2, points.oxygen ? 1 : 0)),
        },
        temperature: {
          value: vitals.temperature.toFixed(1),
          unit: '°C',
          level: vitalLevel(points.temperature),
        },
        respiratoryRate: {
          value: vitals.respiratoryRate,
          unit: '/min',
          level: vitalLevel(points.respiratoryRate),
        },
      },
    };
  });

/** Merge local acknowledgements into the critical lab list (unacknowledged first). */
export const toCriticalLabItems = (labs = [], acknowledgedIds = []) =>
  labs
    .map((lab) => ({
      ...lab,
      acknowledged: lab.acknowledged || acknowledgedIds.includes(lab.id),
      valueLabel: [lab.value, lab.unit].filter((part) => part !== '' && part != null).join(' '),
      rangeLabel:
        lab.low !== null && lab.high !== null
          ? `Ref ${lab.low}–${lab.high}${lab.unit ? ` ${lab.unit}` : ''}`
          : null,
      resulted: formatRelativeTime(lab.resultedAt),
      to: patientPath(lab.patientId),
    }))
    .sort((a, b) => Number(a.acknowledged) - Number(b.acknowledged));

export const ADMISSION_SERIES = [
  { key: 'emergency', label: 'Emergency' },
  { key: 'elective', label: 'Elective' },
  { key: 'transfer', label: 'Transfer' },
];

export const sumAdmissions = (rows = []) =>
  rows.reduce((sum, row) => sum + row.emergency + row.elective + row.transfer, 0);

export const toIsolationItems = (rows = []) =>
  rows.map((row) => {
    const meta = getPrecautionMeta(row.precaution);
    return {
      id: row.id,
      patientId: row.patientId,
      title: row.patientName,
      subtitle: `${row.organism} · ${row.bedNumber} · ${row.ward}`,
      meta: `Since ${formatRelativeTime(row.since)}`,
      precaution: meta,
      to: patientPath(row.patientId),
    };
  });

/** Counts per precaution for the card summary, e.g. "4 contact · 2 droplet". */
export const summarizePrecautions = (rows = []) => {
  const counts = rows.reduce((acc, row) => {
    acc[row.precaution] = (acc[row.precaution] ?? 0) + 1;
    return acc;
  }, {});
  return Object.keys(PRECAUTION_META)
    .filter((key) => counts[key])
    .map((key) => ({
      key,
      label: PRECAUTION_META[key].label,
      tone: PRECAUTION_META[key].tone,
      count: counts[key],
    }));
};

export const toActivityItems = (events = []) =>
  events.map((event) => {
    const meta = ACTIVITY_META[event.type] ?? { icon: Clock, tone: 'neutral' };
    return {
      id: event.id,
      title: event.title,
      subtitle: event.description,
      meta: formatRelativeTime(event.at),
      icon: meta.icon,
      tone: meta.tone,
      to: patientPath(event.patientId),
    };
  });
