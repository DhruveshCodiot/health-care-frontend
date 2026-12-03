import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { PageLoader } from '@/components/common/Spinner';
import { getAuthStep } from '@/features/auth/authFlow';
import { selectAuth } from '@/features/auth/authSlice';
import { getWorkspaceHome } from './workspace';

/**
 * `/` and `/:workspace` -> the user's home dashboard inside their workspace
 * (`/platform/...` or `/<organization code>/...`); anyone mid sign-in goes to their step.
 */
const HomeRedirect = () => {
  const auth = useSelector(selectAuth);
  const step = getAuthStep(auth);

  if (step === undefined) return <PageLoader fullScreen label="Restoring your session…" />;
  return <Navigate to={step ?? getWorkspaceHome(auth)} replace />;
};

export default HomeRedirect;
