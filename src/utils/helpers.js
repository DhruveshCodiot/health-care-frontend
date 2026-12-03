export const noop = () => {};

export const getInitials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

export const getFullName = (entity) =>
  entity ? [entity.firstName, entity.lastName].filter(Boolean).join(' ') : '';

export const capitalize = (value = '') =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : '';

/** `under_observation` -> `Under observation` */
export const humanize = (value = '') => capitalize(String(value).replace(/[_-]+/g, ' '));

/** Drop `undefined`, `null` and empty-string values (used for query params). */
export const compactObject = (obj = {}) =>
  Object.fromEntries(
    Object.entries(obj).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  );

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const percentage = (part, total, decimals = 0) => {
  if (!total) return 0;
  const factor = 10 ** decimals;
  return Math.round((part / total) * 100 * factor) / factor;
};

/** Deterministic colour index from a string - used for avatars. */
export const hashString = (value = '') =>
  [...value].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) | 0, 0);

export const sortBy = (items, field, order = 'asc') => {
  const direction = order === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => {
    const left = a?.[field];
    const right = b?.[field];
    if (left === right) return 0;
    if (left === undefined || left === null) return 1;
    if (right === undefined || right === null) return -1;
    if (typeof left === 'number' && typeof right === 'number') return (left - right) * direction;
    return String(left).localeCompare(String(right), undefined, { numeric: true }) * direction;
  });
};

/** Escape a value for CSV output (also neutralises spreadsheet formula injection). */
const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * Export rows to a CSV download.
 * @param {Array<object>} rows
 * @param {Array<{ key: string, header: string, accessor?: (row) => any }>} columns
 */
export const exportToCsv = (filename, rows, columns) => {
  const header = columns.map((column) => escapeCsvCell(column.header)).join(',');
  const body = rows.map((row) =>
    columns
      .map((column) => escapeCsvCell(column.accessor ? column.accessor(row) : row[column.key]))
      .join(','),
  );
  const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
