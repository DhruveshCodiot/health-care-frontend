import { useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '@/features/auth/authSlice';
import {
  getUserPermissions,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from '@/utils/permissions';

/** Permission checks bound to the signed-in user. UX only - the API enforces access. */
export const usePermission = () => {
  const user = useSelector(selectCurrentUser);

  const can = useCallback((permission) => hasPermission(user, permission), [user]);
  const canAny = useCallback((permissions) => hasAnyPermission(user, permissions), [user]);
  const canAll = useCallback((permissions) => hasAllPermissions(user, permissions), [user]);
  const permissions = useMemo(() => getUserPermissions(user), [user]);

  return { can, canAny, canAll, permissions, role: user?.role ?? null };
};
