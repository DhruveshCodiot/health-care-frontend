import { Ambulance, Hourglass, LogOut, Timer, Users } from 'lucide-react';
import { buildPath, ROUTES } from '@/constants/routes';
import { formatNumber, formatPercent } from '@/utils/formatCurrency';
import { formatTime } from '@/utils/formatDate';
import { capitalize } from '@/utils/helpers';

/** Emergency Severity Index levels. `tone` maps to the EsiBadge colour class. */
export const ESI_META = Object.freeze({
  1: { label: 'ESI 1', name: 'Resuscitation', tone: 'esi1' },
  2: { label: 'ESI 2', name: 'Emergent', tone: 'esi2' },
  3: { label: 'ESI 3', name: 'Urgent', tone: 'esi3' },
  4: { label: 'ESI 4', name: 'Less urgent', tone: 'esi4' },
  5: { label: 'ESI 5', name: 'Non-urgent', tone: 'esi5' },
});

export const getEsiMeta = (level) =>
  ESI_META[level] ?? { label: `ESI ${level}`, name: 'Unknown', tone: 'esi5' };

/** ED journey statuses -> badge presentation. */
export const ED_STATUS_META = Object.freeze({
  waiting: { label: 'Waiting', variant: 'warning' },
  in_treatment: { label: 'In treatment', variant: 'primary' },
  awaiting_results: { label: 'Awaiting results', variant: 'info' },
  admit: { label: 'Admit', variant: 'purple' },
  discharge: { label: 'Discharge', variant: 'success' },
});

export const getEdStatusMeta = (status) =>
  ED_STATUS_META[status] ?? { label: capitalize(status ?? ''), variant: 'neutral' };

/** Board filter tabs; `statuses: null` shows everyone. */
export const BOARD_FILTERS = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'waiting', label: 'Waiting', statuses: ['waiting'] },
  { key: 'treatment', label: 'In treatment', statuses: ['in_treatment', 'awaiting_results'] },
  { key: 'disposition', label: 'Disposition', statuses: ['admit', 'discharge'] },
];

/** 95 -> "1h 35m", 12 -> "12 min". */
export const formatMinutes = (minutes) => {
  if (minutes === null || minutes === undefined) return '—';
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

export const buildEmergencyKpis = (summary, ambulances = []) => {
  if (!summary) return [];
  const doorDelta = summary.avgDoorToDoctor - summary.doorToDoctorTarget;
  const arrivalsDelta = summary.arrivalsToday - summary.arrivalsYesterdaySameTime;
  const nextAmbulance = ambulances[0];
  return [
    {
      key: 'inDepartment',
      title: 'Patients in ED',
      value: formatNumber(summary.inDepartment),
      trend: `${arrivalsDelta >= 0 ? '+' : ''}${arrivalsDelta} arrivals`,
      trendType: arrivalsDelta === 0 ? 'neutral' : arrivalsDelta > 0 ? 'up' : 'down',
      trendIsGood: arrivalsDelta <= 0,
      description: 'vs this time yesterday',
      icon: Users,
      tone: 'primary',
    },
    {
      key: 'waiting',
      title: 'Waiting to Be Seen',
      value: formatNumber(summary.waiting),
      description: `${summary.waitingOverTarget} over triage target`,
      icon: Hourglass,
      tone: summary.waitingOverTarget ? 'warning' : 'info',
    },
    {
      key: 'doorToDoctor',
      title: 'Avg Door-to-Doctor',
      value: formatMinutes(summary.avgDoorToDoctor),
      trend: `${doorDelta > 0 ? '+' : ''}${doorDelta} min`,
      trendType: doorDelta === 0 ? 'neutral' : doorDelta > 0 ? 'up' : 'down',
      trendIsGood: doorDelta <= 0,
      description: `vs ${summary.doorToDoctorTarget} min target`,
      icon: Timer,
      tone: 'accent',
    },
    {
      key: 'lwbs',
      title: 'Left Without Being Seen',
      value: formatPercent(summary.lwbsRate),
      description: `${summary.lwbsCount} of ${summary.arrivalsToday} arrivals today`,
      icon: LogOut,
      tone: summary.lwbsRate > 5 ? 'danger' : 'purple',
    },
    {
      key: 'ambulances',
      title: 'Ambulances Inbound',
      value: formatNumber(summary.ambulancesInbound),
      description: nextAmbulance
        ? `Next in ${formatMinutes(nextAmbulance.etaMinutes)}`
        : 'No pre-alerts',
      icon: Ambulance,
      tone: 'danger',
    },
  ];
};

/** Triage counts with share of the department, highest acuity first. */
export const toTriageRows = (triage = []) => {
  const total = triage.reduce((sum, row) => sum + row.count, 0);
  return {
    total,
    rows: triage.map((row) => ({
      ...row,
      ...getEsiMeta(row.level),
      share: total ? Math.round((row.count / total) * 100) : 0,
      target: row.targetMinutes === 0 ? 'Immediate' : `≤ ${formatMinutes(row.targetMinutes)}`,
    })),
  };
};

/** Board rows ready for the table (formatted times, links, warning text). */
export const toBoardRows = (board = []) =>
  board.map((row) => ({
    ...row,
    to: buildPath(ROUTES.PATIENT_DETAILS, { id: row.patientId }),
    demographics: `${row.age ?? '—'} ${row.gender ? capitalize(row.gender[0]) : ''}`.trim(),
    arrival: formatTime(row.arrivalAt),
    waitLabel: formatMinutes(row.waitMinutes),
    waitContext: row.status === 'waiting' ? 'waiting' : 'to doctor',
    targetLabel: row.targetMinutes === 0 ? 'immediate' : formatMinutes(row.targetMinutes),
    statusMeta: getEdStatusMeta(row.status),
  }));

export const filterBoard = (rows, filterKey) => {
  const filter = BOARD_FILTERS.find((item) => item.key === filterKey);
  return filter?.statuses ? rows.filter((row) => filter.statuses.includes(row.status)) : rows;
};

export const boardFilterTabs = (rows = []) =>
  BOARD_FILTERS.map((filter) => ({
    key: filter.key,
    label: filter.label,
    count: filterBoard(rows, filter.key).length,
  }));

export const ARRIVAL_SERIES = [
  { key: 'walkIn', label: 'Walk-in' },
  { key: 'ambulance', label: 'Ambulance' },
];

export const toAmbulanceItems = (ambulances = []) =>
  ambulances.map((item) => ({
    ...item,
    esiMeta: getEsiMeta(item.esi),
    etaLabel: `ETA ${formatMinutes(item.etaMinutes)}`,
    etaTime: formatTime(item.eta),
    patient: `${item.age ?? '—'} ${item.gender ? capitalize(item.gender) : ''}`.trim(),
  }));

export const toBoardingItems = (boarding = []) =>
  boarding.map((item) => ({
    ...item,
    esiMeta: getEsiMeta(item.esi),
    boardingLabel: formatMinutes(item.boardingMinutes),
    // Boarding over 4 hours breaches the usual ED target.
    breach: item.boardingMinutes > 240,
    to: buildPath(ROUTES.PATIENT_DETAILS, { id: item.patientId }),
  }));
