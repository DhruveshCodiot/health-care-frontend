import { ROLES } from '@/constants/roles';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS } from '@/constants/permissions';
import { PLATFORM_PERMISSIONS as PP, hasPlatformPermission } from '@/constants/platformPermissions';
import { hasPermission } from './permissions';

/** Platform users land on the first platform page their role can open. */
const PLATFORM_HOMES = [
  { path: ROUTES.DASHBOARD_TENANTS, permission: PP.DASHBOARD_VIEW },
  { path: ROUTES.TENANTS, permission: PP.TENANTS_VIEW },
  { path: ROUTES.PLATFORM_STAFF, permission: PP.STAFF_VIEW },
  { path: ROUTES.PLATFORM_ROLES, permission: PP.ROLES_VIEW },
];

/** Preferred landing dashboard per role (used after sign-in and for `/`). */
const ROLE_HOME = {
  [ROLES.DOCTOR]: { path: ROUTES.DASHBOARD_DOCTOR, permission: PERMISSIONS.DASHBOARD_DOCTOR },
  [ROLES.NURSE]: {
    path: ROUTES.DASHBOARD_NURSE_STATION,
    permission: PERMISSIONS.DASHBOARD_NURSE_STATION,
  },
  [ROLES.RECEPTIONIST]: {
    path: ROUTES.DASHBOARD_FRONT_DESK,
    permission: PERMISSIONS.DASHBOARD_FRONT_DESK,
  },
  [ROLES.ACCOUNTANT]: { path: ROUTES.DASHBOARD_FINANCE, permission: PERMISSIONS.DASHBOARD_FINANCE },
};

/** Where a signed-in user should land. Falls back to the overview dashboard. */
export const getHomeRoute = (user) => {
  if (user?.isPlatformStaff) {
    const home = PLATFORM_HOMES.find((item) => hasPlatformPermission(user, item.permission));
    return home?.path ?? ROUTES.SETTINGS_PROFILE;
  }
  const home = user ? ROLE_HOME[user.role] : null;
  return home && hasPermission(user, home.permission) ? home.path : ROUTES.DASHBOARD;
};
