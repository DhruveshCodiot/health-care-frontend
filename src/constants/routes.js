/**
 * Every application path lives here. Never hardcode a path string in a component.
 *
 * App pages are written workspace-relative (`/patients`) and served inside the signed-in
 * workspace (`/riverbend/patients`, `/platform/patients` for super admins); links get the
 * prefix from `@/routes/workspaceNavigation`. Sign-in pages stay at the top level.
 */
export const ROUTES = Object.freeze({
  ROOT: '/',

  // Auth
  LOGIN: '/login',
  MFA_VERIFY: '/login/verify',
  MFA_SETUP: '/login/setup-mfa',
  MFA_RECOVERY_CODES: '/login/recovery-codes',
  SET_PASSWORD: '/login/set-password',
  SELECT_PRACTICE: '/select-practice',
  NO_ACCESS: '/no-access',
  SIGNUP: '/signup',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',

  // App
  DASHBOARD: '/dashboard',
  DASHBOARD_CLINICAL: '/dashboards/clinical',
  DASHBOARD_EMERGENCY: '/dashboards/emergency',
  DASHBOARD_DOCTOR: '/dashboards/doctor',
  DASHBOARD_PATIENT_PORTAL: '/dashboards/patient-portal',
  DASHBOARD_NURSE_STATION: '/dashboards/nurse-station',
  DASHBOARD_FRONT_DESK: '/dashboards/front-desk',
  DASHBOARD_BED_MANAGEMENT: '/dashboards/bed-management',
  DASHBOARD_FINANCE: '/dashboards/finance',
  // Platform (super admin only)
  DASHBOARD_TENANTS: '/dashboards/tenants',

  PATIENTS: '/patients',
  PATIENT_NEW: '/patients/new',
  PATIENT_DETAILS: '/patients/:id',
  PATIENT_EDIT: '/patients/:id/edit',

  APPOINTMENTS: '/appointments',
  APPOINTMENT_NEW: '/appointments/new',
  APPOINTMENT_DETAILS: '/appointments/:id',
  APPOINTMENT_EDIT: '/appointments/:id/edit',

  DOCTORS: '/doctors',
  DOCTOR_NEW: '/doctors/new',
  DOCTOR_DETAILS: '/doctors/:id',
  DOCTOR_EDIT: '/doctors/:id/edit',

  DEPARTMENTS: '/departments',
  DEPARTMENT_DETAILS: '/departments/:id',

  ADMISSIONS: '/admissions',
  BEDS: '/beds',
  PHARMACY: '/pharmacy',
  LABORATORY: '/laboratory',

  BILLING: '/billing',
  BILLING_INVOICES: '/billing/invoices',
  BILLING_PAYMENTS: '/billing/payments',

  STAFF: '/staff',

  // Organization administration (the organization's own roles, clinics and users)
  ORG_ROLES: '/admin/roles',
  ORG_ROLE_NEW: '/admin/roles/new',
  ORG_ROLE_DETAILS: '/admin/roles/:id',
  ORG_CLINICS: '/admin/clinics',
  ORG_USERS: '/admin/users',
  // Care templates the clinic authors (library, mapping and the authoring wizard)
  ORG_TEMPLATES: '/admin/templates',
  ORG_TEMPLATE_NEW: '/admin/templates/new',
  ORG_TEMPLATE_EDIT: '/admin/templates/:id',
  // Dynamic forms (the Forms tab of Templates and the form builder)
  ORG_FORMS: '/admin/templates/forms',
  ORG_FORM_NEW: '/admin/templates/forms/new',
  ORG_FORM_EDIT: '/admin/templates/forms/:id',
  MESSAGES: '/messages',

  // Platform (super admin only)
  TENANTS: '/tenants',
  TENANT_NEW: '/tenants/new',
  TENANT_DETAILS: '/tenants/:id',
  PLATFORM_STAFF: '/team',
  PLATFORM_ROLES: '/roles',
  PLATFORM_ROLE_NEW: '/roles/new',
  PLATFORM_ROLE_DETAILS: '/roles/:id',
  REPORTS: '/reports',

  SETTINGS: '/settings',
  SETTINGS_PROFILE: '/settings/profile',
  SETTINGS_SECURITY: '/settings/security',
  SETTINGS_NOTIFICATIONS: '/settings/notifications',
  /** Platform console only: how the platform sends e-mail. */
  SETTINGS_EMAIL: '/settings/email',

  FORBIDDEN: '/403',
  NOT_FOUND: '*',
});

/**
 * Replace `:param` segments with values.
 * @example buildPath(ROUTES.PATIENT_DETAILS, { id: 'PT-1001' }) // '/patients/PT-1001'
 */
export const buildPath = (path, params = {}) =>
  Object.entries(params).reduce(
    (result, [key, value]) => result.replace(`:${key}`, encodeURIComponent(value)),
    path,
  );
