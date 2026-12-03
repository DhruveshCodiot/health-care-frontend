import { Home, ShieldOff } from 'lucide-react';
import Button from '@/components/common/Button';
import { MESSAGES } from '@/constants/messages';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { getHomeRoute } from '@/utils/navigation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import StatusPage from '../components/StatusPage';

const ForbiddenPage = () => {
  useDocumentTitle('Access denied');
  // The user's own home: platform staff may not be allowed the hospital dashboard.
  const home = getHomeRoute(useSelector(selectCurrentUser));

  return (
    <StatusPage
      code="403"
      icon={ShieldOff}
      title="Access denied"
      message={`${MESSAGES.FORBIDDEN} Contact your administrator if you believe this is a mistake.`}
      actions={
        <Button icon={Home} to={home}>
          Go to Dashboard
        </Button>
      }
    />
  );
};

export default ForbiddenPage;
