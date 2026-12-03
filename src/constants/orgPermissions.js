import { ROLES } from './roles';

/**
 * The organization's own permission keys used by its administration pages (roles, clinics,
 * users). The full list comes from the API (`GET /permissions`); these are the ones the UI
 * checks. Frontend checks are UX only - the API enforces every permission.
 */
export const ORG_PERMISSIONS = Object.freeze({
  ORG_READ: 'org.profile.read',
  ORG_MANAGE: 'org.profile.manage',
  MEMBERS_READ: 'members.read',
  MEMBERS_CREATE: 'members.create',
  MEMBERS_MANAGE: 'members.manage',
  ROLES_READ: 'roles.read',
  ROLES_MANAGE: 'roles.manage',
  // Care templates. Not in the API's permission catalogue yet, so today only organization
  // admins / owners pass these checks.
  TEMPLATES_READ: 'templates.read',
  TEMPLATES_MANAGE: 'templates.manage',
});

/**
 * Can this user do `permission` in their organization? Platform users (no organization) never
 * can. Organization admins / owners hold everything the organization has.
 */
export const hasOrgPermission = (user, permission) => {
  if (!user?.organizationName) return false;
  if (!permission || user.isOrgAdmin || user.role === ROLES.ADMIN) return true;
  return (user.orgPermissions ?? []).includes(permission);
};
