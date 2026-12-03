import { BedDouble, SprayCan, ClipboardList, DoorOpen, Gauge } from 'lucide-react';
import { formatNumber, formatPercent } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';

/**
 * Pure selectors and formatters for the Bed Management dashboard.
 * Components stay presentational: everything they display is derived here.
 */

const MINUTE_MS = 60 * 1000;

// ---------- Domain labels ----------
export const ADMISSION_SOURCE_LABELS = Object.freeze({
  ed: 'ED',
  elective: 'Elective',
  transfer: 'Transfer',
});

/** Badge presentation for admission-queue priorities (text label, never colour alone). */
export const ADMISSION_PRIORITY_META = Object.freeze({
  urgent: { label: 'Urgent', variant: 'danger' },
  high: { label: 'High', variant: 'warning' },
  routine: { label: 'Routine', variant: 'neutral' },
});

export const DISCHARGE_READINESS_META = Object.freeze({
  ready: { label: 'Ready', variant: 'success' },
  pending: { label: 'Pending', variant: 'warning' },
  delayed: { label: 'Delayed', variant: 'danger' },
});

export const CLEANING_STATUS_META = Object.freeze({
  cleaning: { label: 'Cleaning', variant: 'info' },
  requested: { label: 'Requested', variant: 'neutral' },
});

export const ALERT_SEVERITY_META = Object.freeze({
  critical: { label: 'Critical', variant: 'danger', tone: 'danger' },
  warning: { label: 'Near capacity', variant: 'warning', tone: 'warning' },
});

const metaFor = (map, key) => map[key] ?? { label: String(key ?? '—'), variant: 'neutral' };
export const getPriorityMeta = (priority) => metaFor(ADMISSION_PRIORITY_META, priority);
export const getReadinessMeta = (readiness) => metaFor(DISCHARGE_READINESS_META, readiness);
export const getCleaningStatusMeta = (status) => metaFor(CLEANING_STATUS_META, status);
export const getAlertSeverityMeta = (severity) =>
  ALERT_SEVERITY_META[severity] ?? ALERT_SEVERITY_META.warning;

// ---------- Formatters ----------
/** `95` -> `1h 35m`, `40` -> `40 min`. */
export const formatDuration = (minutes) => {
  const value = Math.max(0, Math.round(Number(minutes) || 0));
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

/** Minutes since an ISO timestamp (never negative). */
export const minutesSince = (iso, now = Date.now()) =>
  Math.max(0, Math.round((now - new Date(iso).getTime()) / MINUTE_MS));

export const formatWaitingSince = (iso, now = Date.now()) => formatDuration(minutesSince(iso, now));

export const formatTrendDay = (value) => formatDate(value, 'dayMonth');

/** Whole-percent label for chart axes; `—` for days without a value (e.g. future actuals). */
export const formatOccupancy = (value) =>
  value === null || value === undefined ? '—' : formatPercent(value, { decimals: 0 });

/** One-decimal label used in summaries so they match the KPI tile. */
export const formatOccupancyPrecise = (value) =>
  value === null || value === undefined ? '—' : formatPercent(value);

// ---------- KPIs ----------
const signedPoints = (value) => `${value > 0 ? '+' : ''}${Number(value).toFixed(1)} pts`;

/** StatCard props for the five capacity KPIs. */
export const buildBedKpis = (summary) => {
  if (!summary) return [];
  const change = summary.occupancyChange ?? 0;
  return [
    {
      key: 'occupancy',
      title: 'Bed Occupancy',
      value: formatPercent(summary.occupancyRate),
      trend: signedPoints(change),
      trendType: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral',
      // Rising occupancy shrinks headroom, so a fall is the "good" direction.
      trendIsGood: change <= 0,
      description: 'vs yesterday',
      icon: Gauge,
      tone: 'primary',
    },
    {
      key: 'available',
      title: 'Available Beds',
      value: formatNumber(summary.available),
      description: `of ${formatNumber(summary.totalBeds)} · ${formatNumber(summary.reserved)} reserved`,
      icon: BedDouble,
      tone: 'success',
    },
    {
      key: 'pendingAdmissions',
      title: 'Awaiting a Bed',
      value: formatNumber(summary.pendingAdmissions),
      description: `${formatNumber(summary.urgentAdmissions)} urgent in queue`,
      icon: ClipboardList,
      tone: summary.urgentAdmissions > 0 ? 'danger' : 'warning',
    },
    {
      key: 'expectedDischarges',
      title: 'Discharges Today',
      value: formatNumber(summary.expectedDischarges),
      description: `${formatNumber(summary.readyDischarges)} ready · ${formatNumber(summary.delayedDischarges)} delayed`,
      icon: DoorOpen,
      tone: 'info',
    },
    {
      key: 'turnover',
      title: 'Cleaning / Maintenance',
      value: formatNumber(summary.cleaning + summary.maintenance),
      description: `${formatNumber(summary.cleaning)} cleaning · ${formatNumber(summary.maintenance)} maintenance`,
      icon: SprayCan,
      tone: 'purple',
    },
  ];
};

// ---------- Ward occupancy ----------
/**
 * Stacked-bar series. Colours are palette indices so each bed status keeps the same hue as its
 * badge (occupied blue, reserved purple, cleaning amber, available green).
 */
export const WARD_STATUS_SERIES = Object.freeze([
  { key: 'occupied', label: 'Occupied', paletteIndex: 0 },
  { key: 'reserved', label: 'Reserved', paletteIndex: 4 },
  { key: 'turnover', label: 'Cleaning / maint.', paletteIndex: 2 },
  { key: 'available', label: 'Available', paletteIndex: 6 },
]);

export const buildWardSeries = (palette) =>
  WARD_STATUS_SERIES.map(({ key, label, paletteIndex }) => ({
    key,
    label,
    color: palette[paletteIndex % palette.length],
  }));

export const buildWardChartData = (wards = []) =>
  wards.map((ward) => ({
    ward: ward.name,
    occupied: ward.occupied,
    reserved: ward.reserved,
    turnover: ward.cleaning + ward.maintenance,
    available: ward.available,
  }));

/** Wards ordered by occupancy for the "closest to capacity" hint. */
export const getBusiestWards = (wards = [], count = 3) =>
  [...wards].sort((a, b) => b.occupancyRate - a.occupancyRate).slice(0, count);

// ---------- Occupancy trend ----------
export const OCCUPANCY_TREND_SERIES = Object.freeze([
  { key: 'actual', label: 'Actual occupancy' },
  // `dashed` is honoured once the shared LineChart supports per-series dash styles.
  { key: 'forecast', label: 'Forecast', dashed: true },
]);

/** Peak forecast over the coming days (points without an actual value). */
export const getForecastPeak = (trend = []) => {
  const future = trend.filter((point) => point.actual === null || point.actual === undefined);
  if (!future.length) return null;
  return future.reduce((peak, point) => (point.forecast > peak.forecast ? point : peak));
};

// ---------- Cleaning & turnover ----------
const WARNING_RATIO = 0.75;

/**
 * Status of a housekeeping job vs its target - drives the warning text and meter colour.
 * @returns {{ state: 'overdue'|'due'|'on_track', tone: 'danger'|'warning'|'success', label: string, percent: number }}
 */
export const describeTurnover = (elapsedMinutes, targetMinutes) => {
  const elapsed = Math.max(0, Number(elapsedMinutes) || 0);
  const target = Math.max(1, Number(targetMinutes) || 1);
  const percent = Math.round((elapsed / target) * 100);
  if (elapsed > target) {
    return {
      state: 'overdue',
      tone: 'danger',
      label: `Over target by ${formatDuration(elapsed - target)}`,
      percent,
    };
  }
  if (elapsed >= target * WARNING_RATIO) {
    return {
      state: 'due',
      tone: 'warning',
      label: `Due in ${formatDuration(target - elapsed)}`,
      percent,
    };
  }
  return { state: 'on_track', tone: 'success', label: 'On track', percent };
};

export const countOverdueCleaning = (queue = []) =>
  queue.filter((item) => item.elapsedMinutes > item.targetMinutes).length;

export const TURNOVER_SERIES = Object.freeze([
  { key: 'cleaning', label: 'Cleaning' },
  { key: 'waiting', label: 'Idle until assigned' },
]);

export const buildTurnoverChartData = (turnover = []) =>
  turnover.map((item) => ({ ward: item.ward, cleaning: item.cleaning, waiting: item.waiting }));

export const getAverageTurnover = (turnover = []) =>
  turnover.length
    ? Math.round(
        turnover.reduce((total, item) => total + item.cleaning + item.waiting, 0) / turnover.length,
      )
    : 0;

// ---------- Alerts ----------
export const buildAlertDescription = (alert) =>
  `${formatNumber(alert.occupied)} of ${formatNumber(alert.total)} beds occupied · ${formatNumber(
    alert.available,
  )} available`;
