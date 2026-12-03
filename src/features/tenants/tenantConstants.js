import { browserTimezone } from '@/utils/timezone';

/** Platform tenants (organizations) - shared by the UI, validation and the mock API. */

export const TENANT_STATUS = Object.freeze({
  ACTIVE: 'active',
  INVITED: 'invited', // created; the admin has not completed their first sign-in yet
  SUSPENDED: 'suspended',
});

export const TENANT_STATUS_OPTIONS = [
  { value: TENANT_STATUS.ACTIVE, label: 'Active' },
  { value: TENANT_STATUS.INVITED, label: 'Invited' },
  { value: TENANT_STATUS.SUSPENDED, label: 'Suspended' },
];

/**
 * Workspace = the organization's code and URL segment (`/<workspace>/dashboard`): lowercase
 * letters, digits and single hyphens, 2-40 characters, starting and ending with a letter or
 * digit (the API allows 2-40 of `a-z 0-9 -`).
 */
export const WORKSPACE_MIN = 2;
export const WORKSPACE_MAX = 40;
export const WORKSPACE_PATTERN = /^[a-z0-9](?:[a-z0-9]|-(?!-)){0,38}[a-z0-9]$/;

/** Clinic addresses are US addresses (the API validates state and ZIP code). */
export const US_STATE_OPTIONS = [
  ['AL', 'Alabama'],
  ['AK', 'Alaska'],
  ['AZ', 'Arizona'],
  ['AR', 'Arkansas'],
  ['CA', 'California'],
  ['CO', 'Colorado'],
  ['CT', 'Connecticut'],
  ['DE', 'Delaware'],
  ['DC', 'District of Columbia'],
  ['FL', 'Florida'],
  ['GA', 'Georgia'],
  ['HI', 'Hawaii'],
  ['ID', 'Idaho'],
  ['IL', 'Illinois'],
  ['IN', 'Indiana'],
  ['IA', 'Iowa'],
  ['KS', 'Kansas'],
  ['KY', 'Kentucky'],
  ['LA', 'Louisiana'],
  ['ME', 'Maine'],
  ['MD', 'Maryland'],
  ['MA', 'Massachusetts'],
  ['MI', 'Michigan'],
  ['MN', 'Minnesota'],
  ['MS', 'Mississippi'],
  ['MO', 'Missouri'],
  ['MT', 'Montana'],
  ['NE', 'Nebraska'],
  ['NV', 'Nevada'],
  ['NH', 'New Hampshire'],
  ['NJ', 'New Jersey'],
  ['NM', 'New Mexico'],
  ['NY', 'New York'],
  ['NC', 'North Carolina'],
  ['ND', 'North Dakota'],
  ['OH', 'Ohio'],
  ['OK', 'Oklahoma'],
  ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'],
  ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'],
  ['SD', 'South Dakota'],
  ['TN', 'Tennessee'],
  ['TX', 'Texas'],
  ['UT', 'Utah'],
  ['VT', 'Vermont'],
  ['VA', 'Virginia'],
  ['WA', 'Washington'],
  ['WV', 'West Virginia'],
  ['WI', 'Wisconsin'],
  ['WY', 'Wyoming'],
  ['PR', 'Puerto Rico'],
  ['GU', 'Guam'],
  ['VI', 'U.S. Virgin Islands'],
  ['AS', 'American Samoa'],
  ['MP', 'Northern Mariana Islands'],
].map(([value, name]) => ({ value, label: `${name} (${value})` }));

export const US_STATE_CODES = US_STATE_OPTIONS.map((option) => option.value);

/**
 * Country a new clinic starts with. Location ids stay the same when the API re-imports its
 * data, so the id is safe to keep here. US addresses keep the API's US rules (state code from
 * `US_STATE_CODES`, ZIP code); other countries use the API's state list and a postal code.
 */
export const DEFAULT_CLINIC_COUNTRY = Object.freeze({ id: 233, code: 'US', name: 'United States' });

export const isUsCountry = (countryId) => Number(countryId) === DEFAULT_CLINIC_COUNTRY.id;

/**
 * Clinics don't keep a time zone in the app: dates and times are shown in each viewer's own
 * browser time zone. The API still requires `timezone` when a clinic is created, so until the
 * backend makes it optional a new clinic sends one; set this to false then (edits never send it).
 * Request: docs/backend/clinic-address-international.md.
 */
export const API_REQUIRES_CLINIC_TIMEZONE = true;

/**
 * Time zone sent for a new clinic while `API_REQUIRES_CLINIC_TIMEZONE`:
 * the zone of the computer creating the clinic, under the name the browser reports — the same
 * ICU name list the server checks against (e.g. "Asia/Calcutta"). "Add clinic" copies the
 * organization's first clinic instead (see `clinicInitialValues`). Edits never send it.
 */
export const defaultTimezone = () => browserTimezone();

// ---------- Module access ----------
// What a tenant can use = its enabled organization permissions, grouped into modules by the
// API's permission catalogue (GET /platform/permissions, `groupKey`). Administration
// permissions are always enabled.

// ---------- Tenant users ----------

export const TENANT_USER_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

// ---------- Clinic limit ----------

/** How many clinics a tenant may have. New tenants start with one; the platform can raise it. */
export const DEFAULT_CLINIC_LIMIT = 1;
export const MAX_CLINIC_LIMIT = 50;
