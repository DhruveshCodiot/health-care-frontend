import { Cloud, Layers, Server } from 'lucide-react';

/** Where e-mail settings live: the platform's own, or one tenant's (organization's). */
export const EMAIL_SCOPES = Object.freeze({ PLATFORM: 'platform', TENANT: 'tenant' });

/**
 * Providers. `platform` is only offered to a tenant: it sends with the platform's settings
 * (API `source: 'platform'`); SMTP / SES are the tenant's own (`source: 'custom'`).
 */
export const EMAIL_PROVIDERS = Object.freeze({
  PLATFORM: 'platform',
  SMTP: 'smtp',
  SES: 'ses',
});

export const PROVIDER_OPTIONS = Object.freeze([
  {
    value: EMAIL_PROVIDERS.PLATFORM,
    label: 'Platform default',
    description: "Send with the platform's e-mail settings",
    icon: Layers,
    scopes: [EMAIL_SCOPES.TENANT],
  },
  {
    value: EMAIL_PROVIDERS.SMTP,
    label: 'SMTP',
    description: 'Any mail server - Gmail, Microsoft 365, Zoho or your own',
    icon: Server,
    scopes: [EMAIL_SCOPES.PLATFORM, EMAIL_SCOPES.TENANT],
  },
  {
    value: EMAIL_PROVIDERS.SES,
    label: 'Amazon SES',
    description: 'AWS Simple Email Service',
    icon: Cloud,
    scopes: [EMAIL_SCOPES.PLATFORM, EMAIL_SCOPES.TENANT],
  },
]);

export const PROVIDER_LABEL = Object.freeze(
  Object.fromEntries(PROVIDER_OPTIONS.map((option) => [option.value, option.label])),
);

/** What each scope's settings are used for (shown under the card header). */
export const EMAIL_USES = Object.freeze({
  [EMAIL_SCOPES.PLATFORM]: [
    'New tenant owner invitations',
    'Platform staff invitations',
    'Password resets',
    'Default for tenants without their own',
  ],
  [EMAIL_SCOPES.TENANT]: [
    'New user invitations',
    'Password resets',
    'Appointment reminders',
    'Notifications & reports',
  ],
});

export const SMTP_DEFAULT_PORT = 587;
export const SMTP_SSL_PORT = 465;

/** The only SMTP ports the API accepts. */
export const SMTP_PORT_OPTIONS = Object.freeze([
  { value: '587', label: '587 · STARTTLS (recommended)' },
  { value: '465', label: '465 · SSL/TLS' },
  { value: '2525', label: '2525 · alternative STARTTLS' },
  { value: '25', label: '25 · relay' },
]);

/** Secret fields (SMTP password, SES secret key): keep the stored one, replace it or remove it. */
export const SECRET_ACTIONS = Object.freeze({ KEEP: 'keep', REPLACE: 'replace', REMOVE: 'remove' });

export const SES_REGIONS = Object.freeze([
  { value: 'us-east-1', label: 'US East (N. Virginia) · us-east-1' },
  { value: 'us-east-2', label: 'US East (Ohio) · us-east-2' },
  { value: 'us-west-1', label: 'US West (N. California) · us-west-1' },
  { value: 'us-west-2', label: 'US West (Oregon) · us-west-2' },
  { value: 'ca-central-1', label: 'Canada (Central) · ca-central-1' },
  { value: 'eu-west-1', label: 'Europe (Ireland) · eu-west-1' },
  { value: 'eu-west-2', label: 'Europe (London) · eu-west-2' },
  { value: 'eu-central-1', label: 'Europe (Frankfurt) · eu-central-1' },
  { value: 'ap-south-1', label: 'Asia Pacific (Mumbai) · ap-south-1' },
  { value: 'ap-southeast-1', label: 'Asia Pacific (Singapore) · ap-southeast-1' },
  { value: 'ap-southeast-2', label: 'Asia Pacific (Sydney) · ap-southeast-2' },
  { value: 'ap-northeast-1', label: 'Asia Pacific (Tokyo) · ap-northeast-1' },
]);
