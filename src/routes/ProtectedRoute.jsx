import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { PageLoader } from '@/components/common/Spinner';
import { ROUTES } from '@/constants/routes';
import { getAuthStep } from '@/features/auth/authFlow';
import { selectAuth } from '@/features/auth/authSlice';

/**
 * App screens require an active session (MFA done, practice chosen). Anyone else is sent to
 * the step their session state requires; the current page is kept to return to afterwards.
 */
const ProtectedRoute = ({ children }) => {
  const auth = useSelector(selectAuth);
  const location = useLocation();
  const step = getAuthStep(auth);

  if (step === undefined) return <PageLoader fullScreen label="Restoring your session…" />;
  if (step) {
    const from = step === ROUTES.LOGIN || !location.state?.from ? location : location.state.from;
    return <Navigate to={step} replace state={{ from }} />;
  }
  return children;
};

export default ProtectedRoute;
