import { http } from 'msw';
import {
  FIELD_TYPES,
  FORM_ERROR_CODES,
  FORM_LIMITS,
  FORM_STATUS,
  isChoiceType,
  isUploadType,
} from '@/features/templates/forms/formConstants';
import { DYNAMIC_FORM_SEED } from '../data/dynamicForms';
import { getRequestUser } from '../session';
import { apiError, apiUrl, badRequest, isAuthorized, latency, ok, unauthorized } from '../utils';

/**
 * Dynamic forms the clinic builds (Forms tab of Templates + the form builder). The backend has
 * no such endpoints yet, so these answer whenever the mock API is on - also next to the real
 * API. Contract: docs/backend/dynamic-forms.md.
 */
const BASE = '/care-forms';
const { DRAFT, PUBLISHED } = FORM_STATUS;
const TYPES = Object.values(FIELD_TYPES);
const blank = (value) => value === undefined || value === null || String(value).trim() === '';
const now = () => new Date().toISOString();

const store = { forms: [], sequence: 2000 };

/** Back to the seed (tests). */
export const resetDynamicForms = () => {
  store.forms = structuredClone(DYNAMIC_FORM_SEED);
  store.sequence = 2000;
};
resetDynamicForms();

const find = (id) => store.forms.find((item) => item.id === id);
const notFound = () => apiError(404, FORM_ERROR_CODES.NOT_FOUND, 'Form not found');
const guard = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

const authorName = (request) => {
  const user = getRequestUser(request);
  return user ? `${user.firstName} ${user.lastName}`.trim() : 'You';
};

const validate = (body) => {
  const details = [];
  if (![DRAFT, PUBLISHED].includes(body.status)) details.push('status must be draft or published');
  if (blank(body.title)) details.push('title should not be empty');
  else if (String(body.title).trim().length > FORM_LIMITS.TITLE)
    details.push(`title must be at most ${FORM_LIMITS.TITLE} characters`);

  const fields = Array.isArray(body.fields) ? body.fields : [];
  if (fields.length === 0) details.push('fields must contain at least 1 field');
  if (fields.length > FORM_LIMITS.FIELDS)
    details.push(`fields must contain at most ${FORM_LIMITS.FIELDS} fields`);
  if (new Set(fields.map((field) => field?.id)).size !== fields.length)
    details.push('fields must have unique ids');

  fields.forEach((field, index) => {
    const at = `fields.${index}`;
    if (blank(field?.id)) details.push(`${at}.id should not be empty`);
    if (!TYPES.includes(field?.type)) details.push(`${at}.type is not a known field type`);
    if (blank(field?.label)) details.push(`${at}.label should not be empty`);
    if (typeof field?.required !== 'boolean') details.push(`${at}.required must be a boolean`);
    if (!Number.isInteger(field?.order)) details.push(`${at}.order must be a whole number`);
    if (isChoiceType(field?.type)) {
      const options = Array.isArray(field.options) ? field.options : [];
      if (options.length === 0) details.push(`${at}.options must contain at least 1 option`);
      if (options.some((option) => blank(option?.label) || blank(option?.value)))
        details.push(`${at}.options each need a label and a value`);
      if (new Set(options.map((option) => option?.value)).size !== options.length)
        details.push(`${at}.options must have unique values`);
    }
    if (field?.type === FIELD_TYPES.SCALE) {
      const { min, max } = field.scale ?? {};
      if (![0, 1].includes(min) || !Number.isInteger(max) || max <= min || max > 10)
        details.push(`${at}.scale must run from 0 or 1 up to at most ${FORM_LIMITS.SCALE_MAX}`);
    }
    if (isUploadType(field?.type)) {
      const most = field.upload?.maxFiles;
      if (!Number.isInteger(most) || most < 1 || most > FORM_LIMITS.UPLOADS)
        details.push(`${at}.upload.maxFiles must be between 1 and ${FORM_LIMITS.UPLOADS}`);
    }
    if (field?.type === FIELD_TYPES.RANGE) {
      const { min, max, step } = field.range ?? {};
      if (![min, max, step].every(Number.isFinite) || max <= min || step <= 0)
        details.push(`${at}.range needs min below max and a step above 0`);
    }
    if (field?.type === FIELD_TYPES.RATING) {
      const stars = field.rating?.max;
      if (
        !Number.isInteger(stars) ||
        stars < FORM_LIMITS.RATING_MIN ||
        stars > FORM_LIMITS.RATING_MAX
      )
        details.push(
          `${at}.rating.max must be between ${FORM_LIMITS.RATING_MIN} and ${FORM_LIMITS.RATING_MAX}`,
        );
    }
  });
  return details;
};

const content = (body) => ({
  title: String(body.title).trim(),
  description: body.description ?? null,
  status: body.status,
  // Stored in display order, with `order` renumbered from 0.
  fields: [...body.fields]
    .sort((a, b) => a.order - b.order)
    .map((field, order) => ({ ...field, order })),
});

export const formHandlers = [
  http.get(apiUrl(BASE), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const status = params.get('status');
    const search = (params.get('search') ?? '').trim().toLowerCase();
    const rows = store.forms
      .filter((item) => !status || item.status === status)
      .filter((item) => !search || item.title.toLowerCase().includes(search));
    return ok(structuredClone(rows));
  }),

  http.get(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const record = find(params.id);
    return record ? ok(structuredClone(record)) : notFound();
  }),

  http.post(apiUrl(BASE), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const body = await request.json();
    const details = validate(body);
    if (details.length) return badRequest(details);

    store.sequence += 1;
    const record = {
      id: `FRM-${store.sequence}`,
      ...content(body),
      owner: authorName(request),
      responseCount: 0,
      updatedAt: now(),
    };
    store.forms.unshift(record);
    return ok(structuredClone(record), { status: 201, message: 'Form saved' });
  }),

  http.put(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const record = find(params.id);
    if (!record) return notFound();
    const body = await request.json();
    const details = validate(body);
    if (details.length) return badRequest(details);
    Object.assign(record, content(body), { updatedAt: now() });
    return ok(structuredClone(record), { message: 'Form saved' });
  }),

  http.delete(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const record = find(params.id);
    if (!record) return notFound();
    store.forms = store.forms.filter((item) => item.id !== record.id);
    return ok({ id: record.id }, { message: 'Form deleted' });
  }),
];
