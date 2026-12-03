import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { PageLoader } from '@/components/common/Spinner';
import { getAuthStep } from '@/features/auth/authFlow';
import { selectAuth } from '@/features/auth/authSlice';
import { getWorkspaceHome } from './workspace';

/**
 * Guard for one sign-in step (login, MFA setup, MFA code, recovery codes, practice picker,
 * no access). Renders the step only when the session state calls for it; otherwise sends
 * the user to the right step, or into the app (back to the page they first asked for).
 *
 * @param {{ step: string, children: import('react').ReactNode }} props
 */
const AuthStepRoute = ({ step, children }) => {
  const auth = useSelector(selectAuth);
  const location = useLocation();
  const expected = getAuthStep(auth);

  if (expected === undefined) return <PageLoader fullScreen label="Restoring your session…" />;
  if (expected === step) return children;
  if (expected === null) {
    // <WorkspaceRoute> corrects a `from` page in another workspace.
    const from = location.state?.from;
    return (
      <Navigate
        to={from ? `${from.pathname}${from.search ?? ''}` : getWorkspaceHome(auth)}
        replace
      />
    );
  }
  return <Navigate to={expected} replace state={location.state} />;
};

export default AuthStepRoute;
