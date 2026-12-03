import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import {
  EMAIL_PROVIDERS,
  EMAIL_SCOPES,
  SECRET_ACTIONS,
  SES_REGIONS,
  SMTP_DEFAULT_PORT,
} from './emailSettingsConstants';

/**
 * E-mail delivery settings (SMTP or Amazon SES) for the platform and for each tenant.
 *
 * - Platform (`/platform/email-settings`): new tenant owner invitations, platform staff
 *   e-mail, and the default for tenants without their own settings. `source: 'env'` until it
 *   is first saved (the server's .env values are used), then `'custom'`.
 * - Tenant (`/platform/organizations/:id/email-settings`): everything the organization sends
 *   (new user invitations, password resets, reminders). `source: 'platform'` = uses the
 *   platform's settings, `'custom'` = its own.
 *
 * Secrets are write-only: the API returns `passwordSet` / `passwordHint` (last 4 characters),
 * never the value. In a save, a secret that is left out is kept, `null` removes it and a
 * string replaces it. Contract: docs/backend/email-settings.md (on the real API since
 * 2026-11-26; SMTP ports 25 / 465 / 587 / 2525 only).
 */

const tenantPath = (tenantId) => `${ENDPOINTS.PLATFORM_ORGANIZATIONS}/${tenantId}/email-settings`;
const pathOf = (scope, tenantId) =>
  scope === EMAIL_SCOPES.TENANT ? tenantPath(tenantId) : ENDPOINTS.PLATFORM_EMAIL_SETTINGS;

const trim = (value) => String(value ?? '').trim();
const optional = (value) => trim(value) || null;

/* ---------------------------------------------------------------- adapters */

/** Settings from the API -> Formik values (secret inputs start empty). */
export const toEmailFormValues = (settings, scope = EMAIL_SCOPES.PLATFORM) => {
  const usesPlatform = scope === EMAIL_SCOPES.TENANT && settings?.source !== 'custom';
  const smtp = settings?.smtp ?? {};
  const ses = settings?.ses ?? {};
  return {
    provider: usesPlatform
      ? EMAIL_PROVIDERS.PLATFORM
      : (settings?.provider ?? EMAIL_PROVIDERS.SMTP),
    fromName: settings?.fromName ?? '',
    fromAddress: settings?.fromAddress ?? '',
    replyTo: settings?.replyTo ?? '',
    smtp: {
      host: smtp.host ?? '',
      port: String(smtp.port ?? SMTP_DEFAULT_PORT),
      secure: Boolean(smtp.secure),
      username: smtp.username ?? '',
      password: '',
      passwordAction: smtp.passwordSet ? SECRET_ACTIONS.KEEP : SECRET_ACTIONS.REPLACE,
    },
    ses: {
      region: ses.region ?? SES_REGIONS[0].value,
      accessKeyId: ses.accessKeyId ?? '',
      secretAccessKey: '',
      secretAction: ses.secretAccessKeySet ? SECRET_ACTIONS.KEEP : SECRET_ACTIONS.REPLACE,
    },
  };
};

/** A secret for the payload: left out = keep, `null` = remove, string = replace. */
const secretField = (key, action, value, stored) => {
  if (action === SECRET_ACTIONS.REMOVE) return stored ? { [key]: null } : {};
  if (action === SECRET_ACTIONS.REPLACE && value) return { [key]: value };
  return {};
};

/** Formik values -> the save / test payload. */
export const toEmailPayload = (values, settings, scope = EMAIL_SCOPES.PLATFORM) => {
  if (scope === EMAIL_SCOPES.TENANT && values.provider === EMAIL_PROVIDERS.PLATFORM) {
    return { source: 'platform' };
  }
  const payload = {
    ...(scope === EMAIL_SCOPES.TENANT ? { source: 'custom' } : {}),
    provider: values.provider,
    fromName: trim(values.fromName),
    fromAddress: trim(values.fromAddress).toLowerCase(),
    replyTo: optional(values.replyTo)?.toLowerCase() ?? null,
  };
  if (values.provider === EMAIL_PROVIDERS.SES) {
    payload.ses = {
      region: values.ses.region,
      accessKeyId: optional(values.ses.accessKeyId),
      ...secretField(
        'secretAccessKey',
        values.ses.secretAction,
        trim(values.ses.secretAccessKey),
        settings?.ses?.secretAccessKeySet,
      ),
    };
  } else {
    payload.smtp = {
      host: trim(values.smtp.host).toLowerCase(),
      port: Number(values.smtp.port) || SMTP_DEFAULT_PORT,
      secure: Boolean(values.smtp.secure),
      username: optional(values.smtp.username),
      ...secretField(
        'password',
        values.smtp.passwordAction,
        values.smtp.password,
        settings?.smtp?.passwordSet,
      ),
    };
  }
  return payload;
};

/* ----------------------------------------------------------------- service */

export const emailSettingsService = {
  /** `scope` = 'platform' | 'tenant' (then `tenantId` is the organization id). */
  get: (scope, tenantId) => apiClient.get(pathOf(scope, tenantId)),
  /** Saves the settings; returns them as stored (secrets masked). */
  update: (scope, tenantId, payload) => apiClient.put(pathOf(scope, tenantId), payload),
  /**
   * Sends a test e-mail to `to`. With `settings` (an unsaved payload) the server tests those,
   * filling left-out secrets from the stored ones; without, the saved settings.
   * Returns `{ delivered, provider, from, messageId, durationMs }`; a failed delivery is a
   * 422 `email_delivery_failed` with the provider's reason (not a 5xx: those messages are hidden).
   */
  sendTest: (scope, tenantId, { to, settings }) =>
    apiClient.post(`${pathOf(scope, tenantId)}/test`, { to, ...(settings ? { settings } : {}) }),
};
