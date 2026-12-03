import { useSelector } from 'react-redux';
import { hasOrgPermission } from '@/constants/orgPermissions';
import { hasPlatformPermission } from '@/constants/platformPermissions';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { usePermission } from '@/hooks/usePermission';
import ForbiddenPage from '@/features/errors/pages/ForbiddenPage';

/**
 * Route-level permission guard. Hiding a menu item is not security - every protected page
 * is wrapped in this too (and the API enforces it again).
 *
 * `platformOnly` pages (platform administration) need `user.isPlatformStaff`: organization
 * admins hold every hospital permission but must not reach them. `platformPermission` (e.g.
 * 'roles.edit') is checked against the platform staff member's role.
 *
 * @param {{ permission?: string, anyOf?: string[], platformOnly?: boolean,
 *   platformPermission?: string, children: import('react').ReactNode }} props
 */
const PermissionRoute = ({
  permission,
  anyOf,
  platformOnly = false,
  platformPermission,
  orgPermission,
  children,
}) => {
  const { can, canAny } = usePermission();
  const user = useSelector(selectCurrentUser);
  if (platformOnly && !user?.isPlatformStaff) return <ForbiddenPage />;
  if (platformPermission && !hasPlatformPermission(user, platformPermission)) {
    return <ForbiddenPage />;
  }
  // Organization administration pages: the organization's own permission (e.g. 'roles.read').
  if (orgPermission && !hasOrgPermission(user, orgPermission)) return <ForbiddenPage />;
  const allowed = anyOf ? canAny(anyOf) : can(permission);
  return allowed ? children : <ForbiddenPage />;
};

export default PermissionRoute;
