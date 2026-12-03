import { useCallback } from 'react';
import { useLocation, useNavigate as useRouterNavigate } from 'react-router-dom';
import { getWorkspaceFromPath, toWorkspacePath } from './workspace';

/** The workspace segment of the current URL (`platform`, an organization code), or null. */
export const useWorkspace = () => getWorkspaceFromPath(useLocation().pathname);

/** `(to) => to` scoped to the current workspace: '/patients' -> '/riverbend/patients'. */
export const useWorkspacePath = () => {
  const workspace = useWorkspace();
  return useCallback(
    // The URL segment is already encoded; toWorkspacePath encodes again.
    (to) => toWorkspacePath(workspace && decodeURIComponent(workspace), to),
    [workspace],
  );
};

/**
 * Drop-in for react-router's `useNavigate` that keeps app paths inside the current
 * workspace: `navigate(ROUTES.PATIENTS)` -> `/riverbend/patients`.
 */
export const useNavigate = () => {
  const navigate = useRouterNavigate();
  const scope = useWorkspacePath();
  return useCallback(
    (to, options) => (typeof to === 'number' ? navigate(to) : navigate(scope(to), options)),
    [navigate, scope],
  );
};
