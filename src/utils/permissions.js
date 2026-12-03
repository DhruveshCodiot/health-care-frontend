import { PERMISSIONS } from '@/constants/permissions';
import { hasOrgPermission } from '@/constants/orgPermissions';
import { hasPlatformPermission } from '@/constants/platformPermissions';
import { ROLE_PERMISSIONS } from '@/constants/roles';

/**
 * Resolve the effective permission list for a user (explicit list wins over role defaults).
 * Platform staff with a limited platform role keep their explicit empty list.
 */
export const getUserPermissions = (user) => {
  if (!user) return [];
  if (Array.isArray(user.permissions) && user.permissions.length > 0) return user.permissions;
  if (Array.isArray(user.platformPermissions)) return [];
  return ROLE_PERMISSIONS[user.role] ?? [];
};

/**
 * @example hasPermission(user, 'patients.read')
 * Supports the `*` super-permission and `<resource>.*` wildcards.
 */
export const hasPermission = (user, permission) => {
  if (!permission) return true;
  const granted = getUserPermissions(user);
  if (granted.includes(PERMISSIONS.ALL) || granted.includes(permission)) return true;
  const [resource] = permission.split('.');
  return granted.includes(`${resource}.*`);
};

export const hasAnyPermission = (user, permissions = []) =>
  permissions.length === 0 || permissions.some((permission) => hasPermission(user, permission));

export const hasAllPermissions = (user, permissions = []) =>
  permissions.every((permission) => hasPermission(user, permission));

/**
 * Recursively filter navigation items the user cannot access. Empty groups are removed.
 * `platformOnly` items need `user.isPlatformStaff` regardless of permissions;
 * `platformPermission` items also need that platform permission (e.g. 'tenants.view').
 * `orgPermission` items need that organization permission (e.g. 'roles.read').
 */
export const filterNavigationByPermission = (items, user) =>
  items.reduce((visible, item) => {
    if (item.platformOnly && !user?.isPlatformStaff) return visible;
    if (item.platformPermission && !hasPlatformPermission(user, item.platformPermission))
      return visible;
    if (item.orgPermission && !hasOrgPermission(user, item.orgPermission)) return visible;
    if (!hasPermission(user, item.permission)) return visible;
    if (item.children) {
      const children = filterNavigationByPermission(item.children, user);
      if (children.length === 0) return visible;
      visible.push({ ...item, children });
      return visible;
    }
    visible.push(item);
    return visible;
  }, []);
