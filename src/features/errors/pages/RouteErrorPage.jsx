import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { AlertOctagon, Home, RefreshCw } from 'lucide-react';
import Button from '@/components/common/Button';
import { ENV } from '@/config/env';
import { ROUTES } from '@/constants/routes';
import { reloadOnceForChunkError } from '@/utils/chunkReload';
import StatusPage from '../components/StatusPage';

/** Router-level error element (e.g. a lazy chunk failed to load after a deploy). */
const RouteErrorPage = () => {
  const error = useRouteError();
  // A stale tab after a deploy / dev re-bundle: fetch the current build instead of erroring.
  if (reloadOnceForChunkError(error)) return null;
  if (!ENV.isProduction) console.error('[RouteError]', error);

  const isNotFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <StatusPage
      code={isNotFound ? '404' : undefined}
      icon={AlertOctagon}
      title={isNotFound ? 'Page not found' : 'Something went wrong.'}
      message={
        isNotFound ? "The page you're looking for doesn't exist." : "We couldn't load this page."
      }
      actions={
        <>
          <Button icon={RefreshCw} onClick={() => window.location.reload()}>
            Try Again
          </Button>
          <Button variant="outline" icon={Home} onClick={() => window.location.assign(ROUTES.ROOT)}>
            Go to Dashboard
          </Button>
        </>
      }
    />
  );
};

export default RouteErrorPage;
