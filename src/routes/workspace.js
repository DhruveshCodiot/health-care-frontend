import { ROUTES } from '@/constants/routes';
import { getHomeRoute } from '@/utils/navigation';

/**
 * Workspaces: every app page is served under a first URL segment that names where the user
 * is working - `platform` for super admins, otherwise the selected organization's code:
 *
 *   /platform/dashboard            (user.isPlatformStaff)
 *   /riverbend-demo/patients/PT-1  (organization.code = 'riverbend-demo')
 *
 * Pages and links keep using workspace-relative ROUTES (`/patients/PT-1`); the helpers here
 * add or remove the prefix. Sign-in pages (login, MFA, password reset, ...) stay global.
 */
export const PLATFORM_WORKSPACE = 'platform';

/** Route pattern of the workspace layout. */
export const WORKSPACE_ROUTE = '/:workspace';

const GLOBAL_PATHS = [
  ROUTES.ROOT,
  ROUTES.LOGIN,
  ROUTES.MFA_VERIFY,
  ROUTES.MFA_SETUP,
  ROUTES.MFA_RECOVERY_CODES,
  ROUTES.SET_PASSWORD,
  ROUTES.SELECT_PRACTICE,
  ROUTES.NO_ACCESS,
  ROUTES.SIGNUP,
  ROUTES.FORGOT_PASSWORD,
  ROUTES.RESET_PASSWORD,
];

/** '/billing/invoices?x=1' -> 'billing' */
const firstSegment = (path) => path.split(/[/?#]/)[1] ?? '';

const GLOBAL_SEGMENTS = new Set(GLOBAL_PATHS.map(firstSegment).filter(Boolean));

/** Top-level segments of the app pages ('dashboard', 'patients', '403', ...). */
const APP_SEGMENTS = new Set(
  Object.values(ROUTES)
    .filter((path) => path.startsWith('/') && !GLOBAL_PATHS.includes(path))
    .map(firstSegment),
);

/** True for `patients` in `/patients/...`: a workspace-relative app path. */
export const isAppSegment = (segment) => APP_SEGMENTS.has(segment);

/** Workspace codes that would shadow app or sign-in pages. */
export const isReservedWorkspace = (code) => APP_SEGMENTS.has(code) || GLOBAL_SEGMENTS.has(code);

/** The workspace a session belongs to: `platform`, the organization code, or null. */
export const getWorkspace = ({ user, organization } = {}) => {
  if (!user) return null;
  if (user.isPlatformStaff) return PLATFORM_WORKSPACE;
  return organization?.code ?? null;
};

/** The workspace segment of a URL (as written in the URL), or null outside a workspace. */
export const getWorkspaceFromPath = (pathname = '') => {
  const segment = firstSegment(pathname);
  return segment && !isReservedWorkspace(segment) ? segment : null;
};

const scopePath = (workspace, path) =>
  path.startsWith('/') && isAppSegment(firstSegment(path)) ? `/${workspace}${path}` : path;

/**
 * Put an app path inside a workspace: ('riverbend', '/patients') -> '/riverbend/patients'.
 * Accepts a string or a `{ pathname, search }` object. Sign-in pages, already-scoped paths,
 * relative paths and history deltas are returned unchanged. `workspace` is URL-encoded here.
 */
export const toWorkspacePath = (workspace, to) => {
  if (!workspace) return to;
  const encoded = encodeURIComponent(workspace);
  if (typeof to === 'string') return scopePath(encoded, to);
  if (to && typeof to === 'object' && typeof to.pathname === 'string') {
    return { ...to, pathname: scopePath(encoded, to.pathname) };
  }
  return to;
};

/** '/riverbend/patients/PT-1' -> '/patients/PT-1' (workspace-relative, for matching ROUTES). */
export const stripWorkspace = (pathname) => {
  const workspace = getWorkspaceFromPath(pathname);
  if (!workspace) return pathname;
  return pathname.slice(workspace.length + 1) || ROUTES.ROOT;
};

/** Where an active session lands: its role's home dashboard inside its workspace. */
export const getWorkspaceHome = (auth) =>
  toWorkspacePath(getWorkspace(auth), getHomeRoute(auth.user));
