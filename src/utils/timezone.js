/**
 * Time zones for display, all computed by the browser (Intl). Dates and times in the app are
 * already shown in the viewer's own (browser) time zone by `formatDate`; these helpers describe a
 * clinic's zone and convert "now" into it.
 */

/** The browser's IANA zone, e.g. "Asia/Calcutta" (the name the browser reports). */
export const browserTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

const part = (zone, options, type, date = new Date()) => {
  try {
    return (
      new Intl.DateTimeFormat('en-US', { timeZone: zone, ...options })
        .formatToParts(date)
        .find((item) => item.type === type)?.value ?? ''
    );
  } catch {
    return '';
  }
};

/** "GMT+5:30" ("GMT" for UTC); empty for an unknown zone. */
export const timezoneOffset = (zone, date) =>
  part(zone, { timeZoneName: 'shortOffset' }, 'timeZoneName', date);

/** Minutes east of UTC: "GMT+5:30" -> 330, "GMT-7" -> -420; null for an unknown zone. */
export const offsetMinutes = (zone, date) => {
  const text = timezoneOffset(zone, date);
  if (!text) return null;
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(text);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
};

/**
 * `{ zone, name, offset, label }` for display: "India Standard Time", "GMT+5:30",
 * "India Standard Time · GMT+5:30". Unknown zones fall back to the zone id.
 */
export const describeTimezone = (zone, date) => {
  if (!zone) return { zone: '', name: '', offset: '', label: '' };
  const name =
    part(zone, { timeZoneName: 'long' }, 'timeZoneName', date) || zone.replace(/_/g, ' ');
  const offset = timezoneOffset(zone, date);
  return { zone, name, offset, label: offset ? `${name} · ${offset}` : name };
};

/** The time now in `zone`, e.g. "3:42 PM" (empty for an unknown zone). */
export const timeIn = (zone, date = new Date()) => {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
};

/**
 * How `zone` compares with the viewer's browser: "same time as you", "5h 30m ahead of you",
 * "12h 30m behind you" (empty for an unknown zone).
 */
export const differenceFromBrowser = (zone, date) => {
  const there = offsetMinutes(zone, date);
  const here = offsetMinutes(browserTimezone(), date);
  if (there === null || here === null) return '';
  const diff = there - here;
  if (diff === 0) return 'same time as you';
  const abs = Math.abs(diff);
  const text =
    `${Math.floor(abs / 60) ? `${Math.floor(abs / 60)}h` : ''}${abs % 60 ? ` ${abs % 60}m` : ''}`.trim();
  return `${text} ${diff > 0 ? 'ahead of' : 'behind'} you`;
};
