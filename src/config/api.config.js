import { ENV } from './env';

export const API_CONFIG = Object.freeze({
  baseURL: ENV.apiBaseUrl,
  timeout: ENV.apiTimeout,
  headers: { Accept: 'application/json' },
});

/** Endpoint paths relative to `API_CONFIG.baseURL`. Feature services must use these. */
export const ENDPOINTS = Object.freeze({
  AUTH: {
    LOGIN: '/auth/login',
    SESSION: '/auth/session',
    LOGOUT: '/auth/logout',
    MFA_ENROLLMENT: '/auth/mfa/enrollment',
    MFA_ENROLLMENT_CONFIRM: '/auth/mfa/enrollment/confirm',
    MFA_VERIFY: '/auth/mfa/verify',
    SELECT_ORGANIZATION: '/auth/session/organization',
    FORGOT_PASSWORD: '/auth/password/forgot',
    RESET_PASSWORD: '/auth/password/reset',
    INITIAL_PASSWORD: '/auth/password/initial',
    /** Signed-in devices: GET list, DELETE /:sessionId */
    SESSIONS: '/auth/sessions',
    LOGOUT_ALL: '/auth/logout-all',
    /** Step-up: password + authenticator code, unlocks sensitive actions for 15 minutes. */
    REAUTHENTICATE: '/auth/reauthenticate',
    /** PATCH: the signed-in user's own name and photo -> the session view. */
    PROFILE: '/auth/profile',
    // Not on the backend yet - answered by the mock API:
    SIGNUP: '/auth/signup',
    CHANGE_PASSWORD: '/auth/change-password',
  },
  DASHBOARD: '/dashboard',
  DASHBOARD_ADMISSIONS: '/dashboard/admissions',
  /** Role dashboards: GET /dashboards/:type */
  DASHBOARDS: '/dashboards',
  SEARCH: '/search',
  NOTIFICATIONS: '/notifications',
  MESSAGES: '/messages',
  PATIENTS: '/patients',
  APPOINTMENTS: '/appointments',
  DOCTORS: '/doctors',
  DEPARTMENTS: '/departments',
  ADMISSIONS: '/admissions',
  BEDS: '/beds',
  PHARMACY: '/pharmacy',
  LABORATORY: '/laboratory',
  BILLING: '/billing',
  INVOICES: '/billing/invoices',
  PAYMENTS: '/billing/payments',
  STAFF: '/staff',
  REPORTS: '/reports',
  /** Tenants = organizations. */
  PLATFORM_ORGANIZATIONS: '/platform/organizations',
  /** Organization permission catalogue (module access). */
  PLATFORM_PERMISSIONS: '/platform/permissions',
  PLATFORM_ROLE_TEMPLATES: '/platform/role-templates',
  PLATFORM_ROLES: '/platform/roles',
  PLATFORM_STAFF: '/platform/staff',
  PLATFORM_DASHBOARD: '/platform/dashboard',
  /** Platform e-mail delivery (tenants: PLATFORM_ORGANIZATIONS/:id/email-settings). */
  PLATFORM_EMAIL_SETTINGS: '/platform/email-settings',
  /** Organization administration (the signed-in organization's own data). */
  ORG_PERMISSIONS: '/permissions',
  ORG_ROLES: '/roles',
  ORG_MEMBERS: '/members',
  ORG_CLINICS: '/clinics',
  /** Location lookups: /countries, /countries/{code}/states, .../states/{code}/cities. */
  COUNTRIES: '/countries',
  /** Shared file upload: POST, GET /public/:id (image), GET /:id/content (private). */
  FILES: '/files',
  /** Care templates the clinic authors (mock API; contract: docs/backend/care-templates.md). */
  CARE_TEMPLATES: '/care-templates',
  /** Dynamic forms the clinic builds (mock API; contract: docs/backend/dynamic-forms.md). */
  CARE_FORMS: '/care-forms',
  SETTINGS: '/settings',
  PROFILE: '/profile',
});
