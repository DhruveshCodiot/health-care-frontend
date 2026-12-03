/**
 * Platform console permissions (super-admin workspace `/platform`).
 *
 * Each platform module supports some of these actions; a role grants `<module>.<action>`
 * strings, e.g. `tenants.create`. Any action other than `view` needs `view` on the same module.
 * These are separate from the hospital permissions in `permissions.js` (kept in
 * `user.platformPermissions`, not `user.permissions`).
 */
export const PLATFORM_ACTIONS = Object.freeze([
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'status', label: 'Active / inactive' },
]);

const ALL_ACTIONS = PLATFORM_ACTIONS.map((action) => action.key);

export const PLATFORM_MODULES = Object.freeze([
  {
    key: 'dashboard',
    label: 'Tenant dashboard',
    description: 'Platform KPIs, tenant growth and accounts that need attention',
    actions: ['view'],
  },
  {
    key: 'tenants',
    label: 'Tenants',
    description:
      'Organizations, workspaces and their administrators (status = suspend / reactivate)',
    actions: ['view', 'create', 'edit', 'status'],
  },
  {
    key: 'clinics',
    label: 'Clinics',
    description: "A tenant's clinic sites (create) and its clinic limit (edit)",
    actions: ['view', 'create', 'edit'],
  },
  {
    key: 'modules',
    label: 'Module access',
    description: 'Which product modules each tenant can use',
    actions: ['view', 'edit'],
  },
  {
    key: 'staff',
    label: 'Platform staff',
    description: 'People who work in the platform console',
    actions: ALL_ACTIONS,
  },
  {
    key: 'roles',
    label: 'Roles & permissions',
    description: 'Platform roles and what each one can do',
    actions: ALL_ACTIONS,
  },
]);

export const platformPermission = (module, action) => `${module}.${action}`;

/** Every grantable permission, in matrix order. */
export const ALL_PLATFORM_PERMISSIONS = Object.freeze(
  PLATFORM_MODULES.flatMap((module) =>
    module.actions.map((action) => platformPermission(module.key, action)),
  ),
);

/** Named constants: PP.TENANTS_CREATE === 'tenants.create'. */
export const PLATFORM_PERMISSIONS = Object.freeze(
  Object.fromEntries(
    ALL_PLATFORM_PERMISSIONS.map((permission) => [
      permission.replace('.', '_').toUpperCase(),
      permission,
    ]),
  ),
);

/**
 * Keep a permission list consistent: known permissions only, and `view` added for any module
 * that has another action. Returned in matrix order.
 */
export const normalizePlatformPermissions = (permissions = []) => {
  const granted = new Set(permissions);
  PLATFORM_MODULES.forEach((module) => {
    if (module.actions.some((action) => granted.has(platformPermission(module.key, action)))) {
      granted.add(platformPermission(module.key, 'view'));
    }
  });
  return ALL_PLATFORM_PERMISSIONS.filter((permission) => granted.has(permission));
};

/**
 * A staff member's effective permissions: their role's permissions plus any extra
 * permissions granted to them individually.
 */
export const combinePlatformPermissions = (rolePermissions = [], extraPermissions = []) =>
  normalizePlatformPermissions([...rolePermissions, ...extraPermissions]);

/** Extra permissions worth storing: known, consistent, and not already in the role. */
export const extraPlatformPermissions = (extraPermissions = [], rolePermissions = []) => {
  const fromRole = new Set(rolePermissions);
  return combinePlatformPermissions(rolePermissions, extraPermissions).filter(
    (permission) => !fromRole.has(permission),
  );
};

/**
 * Platform permissions of a user. `null` = unrestricted (a super admin); `[]` for anyone
 * outside the platform console.
 */
export const getPlatformPermissions = (user) => {
  if (!user?.isPlatformStaff) return [];
  return Array.isArray(user.platformPermissions) ? user.platformPermissions : null;
};

/** @example hasPlatformPermission(user, 'tenants.create') */
export const hasPlatformPermission = (user, permission) => {
  if (!user?.isPlatformStaff) return false;
  if (!permission) return true;
  const granted = getPlatformPermissions(user);
  return granted === null || granted.includes(permission);
};
