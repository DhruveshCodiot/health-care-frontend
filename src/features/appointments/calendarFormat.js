import { APP_CONFIG } from '@/config/app.config';

const monthFormatter = new Intl.DateTimeFormat(APP_CONFIG.locale, {
  month: 'long',
  year: 'numeric',
});
const shortMonthFormatter = new Intl.DateTimeFormat(APP_CONFIG.locale, { month: 'short' });
const dayFormatter = new Intl.DateTimeFormat(APP_CONFIG.locale, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

/** "October 2026" */
export const formatMonthTitle = (date) => monthFormatter.format(date);

/** "Thursday, October 22" */
export const formatDayTitle = (date) =>
  Number.isNaN(date?.getTime?.()) ? '—' : dayFormatter.format(date);

/** "Oct" */
export const formatShortMonth = (date) => shortMonthFormatter.format(date);
