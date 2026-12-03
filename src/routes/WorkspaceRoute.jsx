import { useSelector } from 'react-redux';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { selectAuth } from '@/features/auth/authSlice';
import { getWorkspace, getWorkspaceHome, isAppSegment } from './workspace';

/**
 * Keeps the URL's workspace in step with the session (rendered inside <ProtectedRoute>):
 * - `/riverbend/patients` for a Riverbend session            -> rendered;
 * - `/patients` (an old link without a workspace)             -> `/riverbend/patients`;
 * - `/northgate/patients` (another practice, after a switch)  -> `/riverbend/patients`.
 * Super admins always work in `/platform/...`.
 */
const WorkspaceRoute = ({ children }) => {
  const auth = useSelector(selectAuth);
  const { workspace: requested } = useParams();
  const { pathname, search, hash } = useLocation();
  const workspace = getWorkspace(auth);

  if (!workspace) return <Navigate to={ROUTES.NO_ACCESS} replace />;
  if (requested === workspace) return children;

  const encoded = pathname.split('/')[1];
  const appPath = isAppSegment(requested) ? pathname : pathname.slice(encoded.length + 1);
  if (!appPath || appPath === ROUTES.ROOT) return <Navigate to={getWorkspaceHome(auth)} replace />;
  return <Navigate to={`/${encodeURIComponent(workspace)}${appPath}${search}${hash}`} replace />;
};

export default WorkspaceRoute;
