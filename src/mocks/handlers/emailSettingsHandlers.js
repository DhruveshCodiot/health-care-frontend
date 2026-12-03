import { http } from 'msw';
import { getRequestUser } from '../session';
import { apiError, apiUrl, badRequest, isAuthorized, latency, ok, unauthorized } from '../utils';

/**
 * E-mail delivery settings (SMTP / Amazon SES): the platform's and each tenant's.
 * Contract: docs/backend/email-settings.md (on the real API since 2026-11-26). These answer in
 * tests and the offline mock-auth mode only, with the real paths and shapes.
 * Secrets are kept here in memory and only ever returned masked (`passwordHint` = last 4).
 */
const PLATFORM = '/platform/email-settings';
const TENANT = '/platform/organizations/:id/email-settings';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOST =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const ACCESS_KEY_ID = /^[A-Z0-9]{16,128}$/;
const PROVIDERS = ['smtp', 'ses'];
const blank = (value) => value === undefined || value === null || String(value).trim() === '';
const now = () => new Date().toISOString();

/** The server's .env values: what the platform sends with until its settings are saved. */
const ENV_SETTINGS = Object.freeze({
  provider: 'smtp',
  fromName: 'MediCare HMS',
  fromAddress: 'no-reply@medicare-hms.com',
  replyTo: null,
  smtp: {
    host: 'smtp.medicare-hms.com',
    port: 587,
    secure: false,
    username: 'mailer@medicare-hms.com',
    password: 'mock-env-pass-k9Qe',
  },
  ses: { region: 'us-east-1', accessKeyId: null, secretAccessKey: null },
});

const emptyTenant = () => ({
  source: 'platform',
  provider: 'smtp',
  fromName: null,
  fromAddress: null,
  replyTo: null,
  smtp: null,
  ses: null,
  updatedAt: null,
  updatedBy: null,
});

const store = {
  platform: null,
  tenants: new Map(),
};

/** Back to the seed (tests). */
export const resetEmailSettings = () => {
  store.platform = {
    ...structuredClone(ENV_SETTINGS),
    source: 'env',
    updatedAt: null,
    updatedBy: null,
  };
  store.tenants = new Map();
};
resetEmailSettings();

const tenantRecord = (id) => store.tenants.get(id) ?? emptyTenant();

/* ------------------------------------------------------------------ views */

const hint = (secret) => (secret ? String(secret).slice(-4) : null);

const settingsView = (record) => ({
  provider: record.provider,
  fromName: record.fromName,
  fromAddress: record.fromAddress,
  replyTo: record.replyTo,
  smtp: record.smtp && {
    host: record.smtp.host,
    port: record.smtp.port,
    secure: record.smtp.secure,
    username: record.smtp.username,
    passwordSet: Boolean(record.smtp.password),
    passwordHint: hint(record.smtp.password),
  },
  ses: record.ses && {
    region: record.ses.region,
    accessKeyId: record.ses.accessKeyId,
    secretAccessKeySet: Boolean(record.ses.secretAccessKey),
    secretAccessKeyHint: hint(record.ses.secretAccessKey),
  },
  updatedAt: record.updatedAt,
  updatedBy: record.updatedBy,
});

const customTenantCount = () =>
  [...store.tenants.values()].filter((record) => record.source === 'custom').length;

const platformView = () => ({
  scope: 'platform',
  source: store.platform.source,
  ...settingsView(store.platform),
  customTenantCount: customTenantCount(),
});

const platformSummary = () => ({
  provider: store.platform.provider,
  fromName: store.platform.fromName,
  fromAddress: store.platform.fromAddress,
});

const tenantView = (id) => {
  const record = tenantRecord(id);
  return {
    scope: 'tenant',
    organizationId: id,
    source: record.source,
    ...settingsView(record),
    platformDefault: platformSummary(),
  };
};

/* ------------------------------------------------------------- validation */

const settingsDetails = (body = {}) => {
  const details = [];
  if (!PROVIDERS.includes(body.provider)) details.push('provider must be one of: smtp, ses');
  if (blank(body.fromName)) details.push('fromName should not be empty');
  else if (String(body.fromName).length > 80)
    details.push('fromName must be at most 80 characters');
  if (!EMAIL.test(body.fromAddress ?? '')) details.push('fromAddress must be an email');
  if (!blank(body.replyTo) && !EMAIL.test(body.replyTo)) details.push('replyTo must be an email');
  if (body.provider === 'smtp') {
    const smtp = body.smtp ?? {};
    if (!HOST.test(smtp.host ?? '')) details.push('smtp.host must be a host name');
    if (![25, 465, 587, 2525].includes(smtp.port))
      details.push('smtp.port must be one of 25, 465, 587, 2525');
    if (smtp.secure !== undefined && typeof smtp.secure !== 'boolean')
      details.push('smtp.secure must be a boolean');
  }
  if (body.provider === 'ses') {
    const ses = body.ses ?? {};
    if (blank(ses.region)) details.push('ses.region should not be empty');
    if (!blank(ses.accessKeyId) && !ACCESS_KEY_ID.test(ses.accessKeyId))
      details.push('ses.accessKeyId must be an AWS access key ID');
  }
  return details;
};

/** Left out = keep the stored secret, `null` = remove it, a string = replace it. */
const nextSecret = (incoming, stored) =>
  incoming === undefined ? (stored ?? null) : incoming || null;

/** Applies a validated save body onto a stored record. */
const applySettings = (record, body, request) => {
  const next = {
    ...record,
    provider: body.provider,
    fromName: String(body.fromName).trim(),
    fromAddress: String(body.fromAddress).trim().toLowerCase(),
    replyTo: blank(body.replyTo) ? null : String(body.replyTo).trim().toLowerCase(),
  };
  if (body.provider === 'smtp') {
    next.smtp = {
      host: body.smtp.host.toLowerCase(),
      port: body.smtp.port,
      secure: Boolean(body.smtp.secure),
      username: blank(body.smtp.username) ? null : String(body.smtp.username).trim(),
      password: nextSecret(body.smtp.password, record.smtp?.password),
    };
  } else {
    next.ses = {
      region: body.ses.region,
      accessKeyId: blank(body.ses.accessKeyId) ? null : body.ses.accessKeyId,
      secretAccessKey: nextSecret(body.ses.secretAccessKey, record.ses?.secretAccessKey),
    };
  }
  return stamp(next, request);
};

const stamp = (record, request) => {
  const user = getRequestUser(request);
  return {
    ...record,
    updatedAt: now(),
    updatedBy: user ? { id: user.id, fullName: user.name } : null,
  };
};

/** SES keys: both or neither (neither = the server's IAM role). */
const keyPairProblem = (ses) =>
  Boolean(ses?.accessKeyId) !== Boolean(ses?.secretAccessKey)
    ? ['ses.secretAccessKey and ses.accessKeyId go together: set both, or neither for the IAM role']
    : [];

/* --------------------------------------------------------- test delivery */

/** What a delivery with `record` would do: an error message, or null when it goes through. */
const deliveryProblem = (record) => {
  if (record.provider === 'ses') {
    if (record.ses?.accessKeyId?.includes('INVALID'))
      return 'The security token included in the request is invalid (SES InvalidClientTokenId)';
    if (record.fromAddress?.endsWith('.invalid'))
      return `Email address is not verified: ${record.fromAddress} (SES MessageRejected)`;
    return null;
  }
  const smtp = record.smtp ?? {};
  if (/(^|\.)(invalid|localhost)$/.test(smtp.host ?? '') || smtp.host?.startsWith('bad'))
    return `Could not connect to ${smtp.host}:${smtp.port} (ECONNREFUSED)`;
  if (smtp.secure && smtp.port === 587)
    return `TLS handshake failed on ${smtp.host}:587 - port 587 uses STARTTLS; turn SSL/TLS off or use port 465`;
  if (smtp.username && !smtp.password) return '535 5.7.8 Authentication failed: no password set';
  if (smtp.password === 'wrong') return '535 5.7.8 Username and Password not accepted';
  return null;
};

const sendTest = async (request, record) => {
  const body = await request.json().catch(() => ({}));
  if (!EMAIL.test(body.to ?? '')) return badRequest(['to must be an email']);
  const problem = deliveryProblem(record);
  if (problem) return apiError(422, 'email_delivery_failed', problem);
  return ok(
    {
      delivered: true,
      to: body.to.toLowerCase(),
      provider: record.provider,
      from: `${record.fromName} <${record.fromAddress}>`,
      messageId: `<${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}@${
        record.provider === 'ses' ? 'email.amazonses.com' : record.smtp?.host
      }>`,
      durationMs: 300 + Math.round(Math.random() * 500),
    },
    { message: 'Test e-mail sent' },
  );
};

/** Settings to test: an unsaved `settings` body over the stored record (secrets filled in). */
const draftRecord = async (request, stored) => {
  const body = await request
    .clone()
    .json()
    .catch(() => ({}));
  if (!body.settings) return { record: stored };
  const details = settingsDetails(body.settings);
  if (details.length) return { error: badRequest(details.map((detail) => `settings.${detail}`)) };
  return { record: applySettings(stored, body.settings, request) };
};

/* --------------------------------------------------------------- handlers */

const denied = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

export const emailSettingsHandlers = [
  http.get(apiUrl(PLATFORM), async ({ request }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    return ok(platformView());
  }),

  http.put(apiUrl(PLATFORM), async ({ request }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    const body = await request.json().catch(() => ({}));
    const details = settingsDetails(body);
    if (details.length) return badRequest(details);
    const next = { ...applySettings(store.platform, body, request), source: 'custom' };
    const pair = body.provider === 'ses' ? keyPairProblem(next.ses) : [];
    if (pair.length) return badRequest(pair);
    store.platform = next;
    return ok(platformView(), { message: 'E-mail settings saved' });
  }),

  http.post(apiUrl(`${PLATFORM}/test`), async ({ request }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    const { record, error } = await draftRecord(request, store.platform);
    return error ?? sendTest(request, record);
  }),

  http.get(apiUrl(TENANT), async ({ request, params }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    return ok(tenantView(params.id));
  }),

  http.put(apiUrl(TENANT), async ({ request, params }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    const body = await request.json().catch(() => ({}));
    const stored = tenantRecord(params.id);
    if (body.source === 'platform') {
      // the tenant's own settings are kept, so switching back restores them
      store.tenants.set(params.id, stamp({ ...stored, source: 'platform' }, request));
      return ok(tenantView(params.id), { message: 'E-mail settings saved' });
    }
    if (body.source !== 'custom') return badRequest(['source must be one of: platform, custom']);
    const details = settingsDetails(body);
    if (details.length) return badRequest(details);
    const next = { ...applySettings(stored, body, request), source: 'custom' };
    const pair = body.provider === 'ses' ? keyPairProblem(next.ses) : [];
    if (pair.length) return badRequest(pair);
    store.tenants.set(params.id, next);
    return ok(tenantView(params.id), { message: 'E-mail settings saved' });
  }),

  http.post(apiUrl(`${TENANT}/test`), async ({ request, params }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    const stored = tenantRecord(params.id);
    const body = await request
      .clone()
      .json()
      .catch(() => ({}));
    // a tenant on the platform default is tested with the platform's settings
    const usesPlatform = body.settings
      ? body.settings.source === 'platform'
      : stored.source !== 'custom';
    if (usesPlatform) return sendTest(request, store.platform);
    const { record, error } = await draftRecord(request, stored);
    return error ?? sendTest(request, record);
  }),
];
