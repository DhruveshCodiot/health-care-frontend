import { formatCurrency, formatNumber, formatPercent } from '@/utils/formatCurrency';
import { formatDate, toInputDate } from '@/utils/formatDate';
import { CUSTOM_RANGE, MAX_RANGE_DAYS, RANGE_PRESETS, REPORT_CATALOG } from './reportConstants';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Format a report value by its declared `format`.
 * @param {*} value
 * @param {'number'|'currency'|'percent'|'hours'|'days'|'text'} format
 * @param {{ compact?: boolean }} [options]
 */
export const formatReportValue = (value, format, { compact = false } = {}) => {
  if (value === null || value === undefined || value === '') return '—';
  switch (format) {
    case 'currency':
      return formatCurrency(value, { compact });
    case 'percent':
      return formatPercent(value);
    case 'hours':
      return `${formatNumber(value)} h`;
    case 'days':
      return `${formatNumber(value)} days`;
    case 'number':
      return formatNumber(value, { compact });
    default:
      return String(value);
  }
};

/** Axis/tooltip formatter for a chart's `format` (compact so labels stay short). */
export const chartValueFormatter = (format) => (value) =>
  formatReportValue(value, format, { compact: true });

/** x-axis label formatter for time-series charts. */
export const chartDateFormatter = (granularity) => (value) =>
  formatDate(value, granularity === 'month' ? 'monthYear' : 'dayMonth');

export const getReportMeta = (type) =>
  REPORT_CATALOG.find((report) => report.type === type) ?? null;

/** `{ from, to }` (YYYY-MM-DD) for a quick-range preset ending today. */
export const presetToRange = (presetValue, today = new Date()) => {
  const preset =
    RANGE_PRESETS.find((candidate) => candidate.value === presetValue) ?? RANGE_PRESETS[1];
  return {
    from: toInputDate(new Date(today.getTime() - (preset.days - 1) * DAY_MS)),
    to: toInputDate(today),
  };
};

/** The preset matching a range, or `custom`. */
export const rangeToPreset = ({ from, to }, today = new Date()) =>
  RANGE_PRESETS.find((preset) => {
    const range = presetToRange(preset.value, today);
    return range.from === from && range.to === to;
  })?.value ?? CUSTOM_RANGE;

/** Client-side range validation mirroring the API rules. Returns an error message or null. */
export const validateRange = ({ from, to }) => {
  if (!from || !to) return 'Select a start and end date';
  if (from > to) return 'Start date must be on or before the end date';
  const span = (new Date(to).getTime() - new Date(from).getTime()) / DAY_MS;
  if (span > MAX_RANGE_DAYS) return 'Date range cannot exceed one year';
  return null;
};

/** CSV columns for `exportToCsv` from a report table definition (raw values, not formatted). */
export const toCsvColumns = (columns = []) =>
  columns.map((column) => ({ key: column.key, header: column.label }));

export const reportFileName = (report) => `${report.type}-report-${report.from}-to-${report.to}`;
