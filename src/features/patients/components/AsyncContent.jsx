import { Card, EmptyState, ErrorState, SkeletonCard } from '@/components/common';

/**
 * Standard loading / error / empty switch for a screen section backed by one request.
 * Keeps showing stale content while refreshing (`loading && hasData`).
 *
 * @param {{ loading: boolean, error?: { message: string }|null, onRetry?: () => void, hasData: boolean,
 *   isEmpty?: boolean, empty?: { icon?: any, title: string, description?: string, action?: import('react').ReactNode },
 *   errorTitle?: string, skeleton?: import('react').ReactNode, children: import('react').ReactNode }} props
 */
const AsyncContent = ({
  loading,
  error,
  onRetry,
  hasData,
  isEmpty = false,
  empty,
  errorTitle,
  skeleton,
  children,
}) => {
  if (loading && !hasData) {
    return (
      skeleton ?? (
        <div className="grid grid-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      )
    );
  }
  if (error && !hasData) {
    return (
      <Card>
        <ErrorState title={errorTitle} message={error.message} onRetry={onRetry} />
      </Card>
    );
  }
  if (isEmpty) {
    return (
      <Card>
        <EmptyState {...empty} />
      </Card>
    );
  }
  return children;
};

export default AsyncContent;
