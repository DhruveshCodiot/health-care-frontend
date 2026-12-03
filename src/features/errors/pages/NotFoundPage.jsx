import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { ArrowLeft, Home, SearchX } from 'lucide-react';
import Button from '@/components/common/Button';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { getHomeRoute } from '@/utils/navigation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import StatusPage from '../components/StatusPage';

const NotFoundPage = () => {
  const navigate = useNavigate();
  useDocumentTitle('Page not found');
  const home = getHomeRoute(useSelector(selectCurrentUser));

  return (
    <StatusPage
      code="404"
      icon={SearchX}
      title="Page not found"
      message="The page you're looking for doesn't exist or has been moved."
      actions={
        <>
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(-1)}>
            Go back
          </Button>
          <Button icon={Home} to={home}>
            Go to Dashboard
          </Button>
        </>
      }
    />
  );
};

export default NotFoundPage;
