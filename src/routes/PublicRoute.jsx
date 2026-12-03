import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { selectAuth } from '@/features/auth/authSlice';
import { getWorkspaceHome } from './workspace';

/**
 * Guest pages outside the sign-in flow (signup, forgot/reset password). Signed-in users
 * are sent to where they were heading, or their home dashboard. Set `allowAuthenticated`
 * for pages such as reset-password links.
 */
const PublicRoute = ({ children, allowAuthenticated = false }) => {
  const auth = useSelector(selectAuth);
  const location = useLocation();

  if (auth.isAuthenticated && !allowAuthenticated) {
    const destination = location.state?.from?.pathname ?? getWorkspaceHome(auth);
    return <Navigate to={destination} replace />;
  }

  return children;
};

export default PublicRoute;
