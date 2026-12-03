import { http } from 'msw';
import { isBodyPartCode } from '@/components/appointment/BodyPainSelector/bodyParts.config';
import {
  CHRONICITY_OPTIONS,
  CPT_CATALOGUE,
  SURGICAL_OPTIONS,
  TEMPLATE_ERROR_CODES,
  TEMPLATE_LIMITS,
  TEMPLATE_STATUS,
} from '@/features/templates/templateConstants';
import {
  analyseMatcher,
  isDxFamily,
  nextVersion,
  TEMPLATE_CODE,
} from '@/features/templates/templateHelpers';
import { CARE_TEMPLATE_SEED } from '../data/careTemplates';
import { getRequestUser } from '../session';
import { apiError, apiUrl, badRequest, isAuthorized, latency, ok, unauthorized } from '../utils';

/**
 * Care templates the clinic authors (library + authoring wizard). The backend has no such
 * endpoints yet, so these answer whenever the mock API is on - also next to the real API.
 * Contract: docs/backend/care-templates.md.
 */
const BASE = '/care-templates';
const { DRAFT, ACTIVE, ARCHIVED } = TEMPLATE_STATUS;
const FIELDS = [
  'name',
  'code',
  'description',
  'status',
  'matcher',
  'measures',
  'outcome',
  'phases',
  'codes',
  'documentation',
  'bump',
  'changeNote',
];
const values = (options) => options.map((option) => option.value);
const blank = (value) => value === undefined || value === null || String(value).trim() === '';
const now = () => new Date().toISOString();

const store = { templates: [], sequence: 2000 };

/** Back to the seed (tests). */
export const resetCareTemplates = () => {
  store.templates = structuredClone(CARE_TEMPLATE_SEED);
  store.sequence = 2000;
};
resetCareTemplates();

const find = (id) => store.templates.find((item) => item.id === id);
const notFound = () => apiError(404, 'template_not_found', 'Template not found');
const guard = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

const authorName = (request) => {
  const user = getRequestUser(request);
  return user ? `${user.firstName} ${user.lastName}`.trim() : 'You';
};

/* -------------------------------------------------------------- validation */

const validate = (body) => {
  const details = Object.keys(body)
    .filter((key) => !FIELDS.includes(key))
    .map((key) => `property ${key} should not exist`);
  const publishing = body.status === ACTIVE;
  const matcher = body.matcher ?? {};

  if (![DRAFT, ACTIVE].includes(body.status)) details.push('status must be draft or active');
  if (blank(body.name)) details.push('name should not be empty');
  else if (String(body.name).trim().length > 120)
    details.push('name must be at most 120 characters');
  if (!TEMPLATE_CODE.test(body.code ?? '')) details.push('code must look like tpl.region.name');

  const regions = Array.isArray(matcher.regions) ? matcher.regions : [];
  if (regions.some((region) => !isBodyPartCode(region?.code)))
    details.push('matcher.regions contains an unknown region code');
  if (regions.length > TEMPLATE_LIMITS.REGIONS)
    details.push(`matcher.regions must contain at most ${TEMPLATE_LIMITS.REGIONS} regions`);
  if ((matcher.dxFamilies ?? []).some((family) => !isDxFamily(family)))
    details.push('matcher.dxFamilies must be ICD-10 code prefixes');
  if (matcher.chronicity && !values(CHRONICITY_OPTIONS).includes(matcher.chronicity))
    details.push('matcher.chronicity is not a known value');
  if (matcher.surgical && !values(SURGICAL_OPTIONS).includes(matcher.surgical))
    details.push('matcher.surgical is not a known value');
  if ((body.codes ?? []).some((item) => !CPT_CATALOGUE.some((cpt) => cpt.code === item?.code)))
    details.push('codes contains an unknown procedure code');

  if (publishing) {
    if (regions.length === 0) details.push('matcher.regions must contain at least 1 region');
    if (!body.measures?.length) details.push('measures must contain at least 1 measure');
    if (!body.phases?.length) details.push('phases must contain at least 1 phase');
    else if (body.phases.some((phase) => blank(phase.name) || blank(phase.gate)))
      details.push('phases each need a name and a gate');
    if (!body.codes?.length) details.push('codes must contain at least 1 code');
    const every = body.documentation?.progressNoteEvery;
    if (!Number.isInteger(every) || every < 1 || every > 30)
      details.push('documentation.progressNoteEvery must be between 1 and 30');
  }
  return details;
};

/** 409 when the id is taken, or when publishing would tie with another active template. */
const conflict = (body, selfId) => {
  if (store.templates.some((item) => item.id !== selfId && item.code === body.code)) {
    return apiError(
      409,
      TEMPLATE_ERROR_CODES.CODE_TAKEN,
      `Another template already uses the id ${body.code}`,
    );
  }
  if (body.status === ACTIVE) {
    const [other] = analyseMatcher(body.matcher, store.templates, selfId).collisions;
    if (other) {
      return apiError(
        409,
        TEMPLATE_ERROR_CODES.CONFLICT,
        `This matcher fits the same patients as ${other.name} (${other.code}) with the same specificity. Narrow one of them.`,
      );
    }
  }
  return null;
};

const content = (body) => ({
  name: String(body.name).trim(),
  code: body.code,
  description: body.description ?? null,
  matcher: {
    regions: (body.matcher?.regions ?? []).map(({ code, view }) => ({ code, view })),
    dxFamilies: body.matcher?.dxFamilies ?? [],
    chronicity: body.matcher?.chronicity ?? 'any',
    surgical: body.matcher?.surgical ?? 'any',
  },
  measures: body.measures ?? [],
  outcome: body.outcome ?? null,
  phases: body.phases ?? [],
  codes: body.codes ?? [],
  documentation: {
    subjectivePrompts: body.documentation?.subjectivePrompts ?? null,
    hepStartingSet: body.documentation?.hepStartingSet ?? null,
    progressNoteEvery: body.documentation?.progressNoteEvery ?? null,
  },
});

/** Publishing stamps a new version; a draft save leaves versions alone. */
const publish = (record, body, request) => {
  const version = nextVersion(record.version, body.bump);
  const at = now();
  record.status = ACTIVE;
  record.version = version;
  record.versions = [
    {
      version,
      publishedAt: at,
      publishedBy: authorName(request),
      note: body.changeNote ?? (record.versions.length ? null : 'Initial version'),
    },
    ...record.versions,
  ];
};

export const templateHandlers = [
  http.get(apiUrl(BASE), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const status = params.get('status');
    const search = (params.get('search') ?? '').trim().toLowerCase();
    const rows = store.templates
      .filter((item) => !status || item.status === status)
      .filter(
        (item) =>
          !search ||
          item.name.toLowerCase().includes(search) ||
          item.code.toLowerCase().includes(search),
      );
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
    const clash = conflict(body, null);
    if (clash) return clash;

    store.sequence += 1;
    const record = {
      id: `TPL-${store.sequence}`,
      ...content(body),
      status: DRAFT,
      version: null,
      owner: authorName(request),
      patients: [],
      versions: [],
      updatedAt: now(),
    };
    if (body.status === ACTIVE) publish(record, body, request);
    store.templates.unshift(record);
    return ok(structuredClone(record), {
      status: 201,
      message: body.status === ACTIVE ? 'Template published' : 'Draft saved',
    });
  }),

  http.put(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const record = find(params.id);
    if (!record) return notFound();
    const body = await request.json();
    const details = validate(body);
    // A published template keeps its id and cannot go back to a draft.
    if (record.version && body.code !== record.code)
      details.push('code cannot change once the template is published');
    if (record.version && body.status === DRAFT)
      details.push('status cannot go back to draft once the template is published');
    if (details.length) return badRequest(details);
    const clash = conflict(body, record.id);
    if (clash) return clash;

    Object.assign(record, content(body), { updatedAt: now() });
    if (body.status === ACTIVE) publish(record, body, request);
    return ok(structuredClone(record), {
      message: body.status === ACTIVE ? 'Template published' : 'Draft saved',
    });
  }),

  http.patch(apiUrl(`${BASE}/:id/status`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const record = find(params.id);
    if (!record) return notFound();
    const { status } = await request.json();
    if (![ACTIVE, ARCHIVED].includes(status) || !record.version)
      return badRequest(['status must be active or archived, on a published template']);
    if (status === ACTIVE) {
      const [other] = analyseMatcher(record.matcher, store.templates, record.id).collisions;
      if (other) {
        return apiError(
          409,
          TEMPLATE_ERROR_CODES.CONFLICT,
          `${other.name} now covers the same patients. Edit one of them before restoring this template.`,
        );
      }
    }
    record.status = status;
    record.updatedAt = now();
    return ok(structuredClone(record));
  }),

  http.delete(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const record = find(params.id);
    if (!record) return notFound();
    if (record.status !== DRAFT) {
      return apiError(
        409,
        TEMPLATE_ERROR_CODES.NOT_DRAFT,
        'Only a draft can be deleted. Archive a published template instead.',
      );
    }
    store.templates = store.templates.filter((item) => item.id !== record.id);
    return ok({ id: record.id }, { message: 'Draft deleted' });
  }),
];
