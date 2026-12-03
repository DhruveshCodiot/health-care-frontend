import { forwardRef } from 'react';
import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  Navigate as RouterNavigate,
} from 'react-router-dom';
import { useWorkspacePath } from './useWorkspaceNavigate';

/**
 * Drop-in replacements for react-router's Link / NavLink / Navigate that keep app paths
 * inside the current workspace: `<Link to={ROUTES.PATIENTS}>` renders `/riverbend/patients`
 * (`/platform/patients` for super admins). Sign-in pages and relative paths are unchanged.
 * For navigation in code use `useNavigate` from `./useWorkspaceNavigate`.
 */
export const Link = forwardRef(function WorkspaceLink({ to, ...props }, ref) {
  const scope = useWorkspacePath();
  return <RouterLink ref={ref} to={scope(to)} {...props} />;
});

export const NavLink = forwardRef(function WorkspaceNavLink({ to, ...props }, ref) {
  const scope = useWorkspacePath();
  return <RouterNavLink ref={ref} to={scope(to)} {...props} />;
});

export const Navigate = ({ to, ...props }) => {
  const scope = useWorkspacePath();
  return <RouterNavigate to={scope(to)} {...props} />;
};
