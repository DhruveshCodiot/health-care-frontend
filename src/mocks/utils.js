import { HttpResponse, delay } from 'msw';
import { ENV } from '@/config/env';
import { sortBy } from '@/utils/helpers';

/** Absolute URL for a handler, e.g. apiUrl('/patients/:id'). */
export const apiUrl = (path) => `${ENV.apiBaseUrl}${path}`;

/** Realistic latency in the browser; none under test. */
export const latency = () =>
  ENV.isTest ? Promise.resolve() : delay(Math.round(250 + Math.random() * 450));

/** Success envelope: `{ success, message, data, meta }`. */
export const ok = (data, { message = 'Request successful', meta, status = 200 } = {}) =>
  HttpResponse.json({ success: true, message, data, ...(meta ? { meta } : {}) }, { status });

/** Error envelope: `{ success: false, message, errors }`. */
export const fail = (status, message, errors) =>
  HttpResponse.json({ success: false, message, ...(errors ? { errors } : {}) }, { status });

export const notFound = (entity = 'Record') => fail(404, `${entity} not found`);

/**
 * The real API's error envelope: `{ error: { code, message, details? } }`. Mocks of endpoints
 * that exist on the backend use it, so the app handles the real shapes.
 */
export const apiError = (status, code, message, details) =>
  HttpResponse.json(
    { error: { code, message, ...(details?.length ? { details } : {}) } },
    { status },
  );

/** 400 with one detail per problem, each starting with the field path (as the API does). */
export const badRequest = (details) =>
  apiError(400, 'validation_failed', 'Validation failed', details);

export const validationError = (errors) => fail(422, 'Validation failed', errors);

/** Minimal bearer check so the 401 / session-expired flow can be exercised. */
export const getAuthToken = (request) => {
  const header = request.headers.get('Authorization') ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

export const isAuthorized = (request) => Boolean(getAuthToken(request)?.startsWith('mock-access-'));

export const unauthorized = () => fail(401, 'Authentication required');

/**
 * Search, filter, sort and paginate a collection from URL query params.
 * - `search` matches (case-insensitive) any of `searchFields`
 * - any param in `filterFields` filters by exact equality (string compare)
 * - `dateField` + `from`/`to` (YYYY-MM-DD) filters by date range
 * - `sortBy` / `sortOrder`, `page` / `limit`
 */
export const queryCollection = (
  items,
  searchParams,
  { searchFields = [], filterFields = [], dateField, defaultSort } = {},
) => {
  let result = items;

  const search = searchParams.get('search')?.trim().toLowerCase();
  if (search) {
    result = result.filter((item) =>
      searchFields.some((field) =>
        String(item[field] ?? '')
          .toLowerCase()
          .includes(search),
      ),
    );
  }

  filterFields.forEach((field) => {
    const value = searchParams.get(field);
    if (value) result = result.filter((item) => String(item[field]) === value);
  });

  if (dateField) {
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    if (from) result = result.filter((item) => item[dateField]?.slice(0, 10) >= from);
    if (to) result = result.filter((item) => item[dateField]?.slice(0, 10) <= to);
  }

  const sortField = searchParams.get('sortBy') ?? defaultSort?.field;
  const sortOrder = searchParams.get('sortOrder') ?? defaultSort?.order ?? 'asc';
  if (sortField) result = sortBy(result, sortField, sortOrder);

  return paginate(result, searchParams);
};

export const paginate = (items, searchParams) => {
  const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 10, 1), 200);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(Number(searchParams.get('page')) || 1, 1), totalPages);
  const start = (page - 1) * limit;
  return {
    data: items.slice(start, start + limit),
    meta: { page, limit, total, totalPages },
  };
};

/** Next sequential id with a prefix, e.g. nextId(items, 'PT-', 1000) -> 'PT-1121'. */
export const nextId = (items, prefix, base = 1000) => {
  const max = items.reduce((highest, item) => {
    const numeric = Number(String(item.id).replace(prefix, ''));
    return Number.isFinite(numeric) ? Math.max(highest, numeric) : highest;
  }, base);
  return `${prefix}${max + 1}`;
};
