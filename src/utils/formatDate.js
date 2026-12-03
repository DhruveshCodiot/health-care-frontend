import { APP_CONFIG } from '@/config/app.config';

const toDate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatter = (options) => new Intl.DateTimeFormat(APP_CONFIG.locale, options);

const FORMATS = {
  date: formatter({ day: '2-digit', month: 'short', year: 'numeric' }),
  dateTime: formatter({
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }),
  time: formatter({ hour: '2-digit', minute: '2-digit' }),
  dayMonth: formatter({ day: '2-digit', month: 'short' }),
  monthYear: formatter({ month: 'short', year: 'numeric' }),
  weekday: formatter({ weekday: 'short' }),
};

/** @param {'date'|'dateTime'|'time'|'dayMonth'|'monthYear'|'weekday'} format */
export const formatDate = (value, format = 'date', fallback = '—') => {
  const date = toDate(value);
  return date ? FORMATS[format].format(date) : fallback;
};

export const formatDateTime = (value, fallback) => formatDate(value, 'dateTime', fallback);

export const formatTime = (value, fallback) => formatDate(value, 'time', fallback);

const RELATIVE_UNITS = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
];

const relativeFormatter = new Intl.RelativeTimeFormat(APP_CONFIG.locale, { numeric: 'auto' });

export const formatRelativeTime = (value, now = Date.now()) => {
  const date = toDate(value);
  if (!date) return '—';
  const diffSeconds = Math.round((date.getTime() - now) / 1000);
  const abs = Math.abs(diffSeconds);
  if (abs < 45) return 'just now';
  const [unit, seconds] = RELATIVE_UNITS.find(([, s]) => abs >= s) ?? ['minute', 60];
  return relativeFormatter.format(Math.round(diffSeconds / seconds), unit);
};

/** `YYYY-MM-DD` for `<input type="date">`. */
export const toInputDate = (value) => {
  const date = toDate(value);
  if (!date) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const calculateAge = (dateOfBirth, now = new Date()) => {
  const dob = toDate(dateOfBirth);
  if (!dob) return null;
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
};

export const isSameDay = (a, b) => {
  const first = toDate(a);
  const second = toDate(b);
  return Boolean(first && second && first.toDateString() === second.toDateString());
};
