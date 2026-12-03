import { API_CONFIG, ENDPOINTS } from '@/config/api.config';
import { ROLE_PERMISSIONS, ROLES } from '@/constants/roles';

/** Session states returned by the API. */
export const SESSION_STATES = Object.freeze({
  /** Signed in with a temporary password from an administrator: set your own first. */
  PASSWORD_CHANGE_REQUIRED: 'password_change_required',
  MFA_PENDING: 'mfa_pending',
  MFA_ENROLLMENT: 'mfa_enrollment',
  ACTIVE: 'active',
});

/**
 * API role codes -> this app's roles. Phase 1 maps to three app roles; extend this
 * table as more roles and APIs come online. First match wins (highest privilege).
 */
const ROLE_RULES = [
  { appRole: ROLES.ADMIN, codes: ['super_admin', 'superadmin', 'owner', 'admin'] },
  { appRole: ROLES.RECEPTIONIST, codes: ['front_desk', 'frontdesk', 'receptionist'] },
  {
    appRole: ROLES.DOCTOR,
    codes: ['pt', 'pta', 'physical_therapist', 'clinician', 'therapist', 'ma', 'doctor'],
  },
];
const CLINICAL_CREDENTIALS = ['PT', 'PTA', 'MA'];

/**
 * Hospital data is still mocked: each app role borrows a mock-API demo user so dashboards
 * and lists have data. Remove when the backend serves the hospital data.
 */
export const MOCK_DOMAIN_USERS = Object.freeze({
  [ROLES.ADMIN]: 'USR-1',
  [ROLES.DOCTOR]: 'USR-2',
  [ROLES.RECEPTIONIST]: 'USR-4',
});

/** App role for a session view, or null when no API role is mapped yet. */
export const mapAppRole = (view) => {
  if (view.user?.isSuperAdmin) return ROLES.ADMIN;
  const codes = [...(view.organization?.roleCodes ?? []), ...(view.user?.roles ?? [])].map((code) =>
    String(code).toLowerCase(),
  );
  const rule = ROLE_RULES.find(({ codes: ruleCodes }) =>
    ruleCodes.some((code) => codes.includes(code)),
  );
  if (rule) return rule.appRole;
  if (CLINICAL_CREDENTIALS.includes(view.organization?.credentialType)) return ROLES.DOCTOR;
  return null;
};

/**
 * The signed-in user in the shape the app uses (name parts, role, permissions).
 * App permissions come from the mapped role; the API's own permissions are kept alongside
 * for features that need them. All of this only hides UI - the API enforces access.
 */
export const toAppUser = (view) => {
  const { user, organization } = view;
  const fullName = (user.fullName || user.email || '').trim();
  const [firstName = '', ...rest] = fullName.split(/\s+/);
  const role = view.state === SESSION_STATES.ACTIVE ? mapAppRole(view) : null;
  // Platform console: super admins and platform staff (a platform role + extra permissions).
  // Older sessions without `isPlatformStaff` treat a super admin as platform staff.
  const isPlatformStaff = Boolean(user.isPlatformStaff ?? user.isSuperAdmin);
  // null = unrestricted (super admin); otherwise the effective role + extra permissions.
  let platformPermissions = null;
  if (isPlatformStaff && !user.isSuperAdmin) {
    platformPermissions = Array.isArray(user.platformPermissions) ? user.platformPermissions : [];
  }
  return {
    id: user.id,
    email: user.email,
    fullName,
    firstName,
    lastName: rest.join(' '),
    role,
    // Platform staff with a limited platform role don't get the hospital pages.
    permissions: role && !platformPermissions ? ROLE_PERMISSIONS[role] : [],
    isSuperAdmin: Boolean(user.isSuperAdmin),
    isPlatformStaff,
    platformRole: isPlatformStaff ? (user.platformRole ?? null) : null,
    platformPermissions,
    apiRoles: user.roles ?? [],
    apiPermissions: user.permissions ?? [],
    organizationName: organization?.name ?? null,
    // The organization's own permission keys (e.g. 'roles.manage') for its admin pages.
    orgPermissions: organization?.permissions ?? [],
    isOrgAdmin: Boolean(organization?.isOrgAdmin),
    // The person's photo in the selected organization (public image link, usable in <img>).
    imageId: user.imageId ?? null,
    avatar: user.imageId
      ? `${API_CONFIG.baseURL}${ENDPOINTS.FILES}/public/${encodeURIComponent(user.imageId)}`
      : (user.imageUrl ?? null),
  };
};

/** Fields of the session view kept in Redux (the CSRF token stays in the API client). */
export const toSessionState = (view) => ({
  sessionState: view.state,
  user: toAppUser(view),
  organization: view.organization ?? null,
  organizations: view.organizations ?? [],
  idleExpiresAt: view.idleExpiresAt ?? null,
  absoluteExpiresAt: view.absoluteExpiresAt ?? null,
  recoveryCodesRemaining: view.recoveryCodesRemaining ?? null,
});
