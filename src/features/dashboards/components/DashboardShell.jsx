import { RefreshCw } from 'lucide-react';
import Button from '@/components/common/Button';
import ErrorState from '@/components/common/ErrorState';
import { SkeletonCard } from '@/components/common/Skeleton';
import PageContainer from '@/components/layout/PageContainer';
import { formatTime } from '@/utils/formatDate';
import DashboardGrid, { GridItem } from './DashboardGrid';
import styles from './Dashboards.module.css';

const DefaultSkeleton = () => (
  <>
    <div className="grid grid-4">
      {Array.from({ length: 4 }, (_, index) => (
        <SkeletonCard key={index} lines={2} />
      ))}
    </div>
    <DashboardGrid>
      <GridItem span={8}>
        <SkeletonCard lines={9} />
      </GridItem>
      <GridItem span={4}>
        <SkeletonCard lines={9} />
      </GridItem>
    </DashboardGrid>
  </>
);

/**
 * Page frame for every role dashboard: title, "updated" time, refresh button and the
 * loading / error states. Children render only once data exists.
 *
 * @param {{
 *   title: import('react').ReactNode, subtitle?: import('react').ReactNode, documentTitle?: string,
 *   data: any, loading: boolean, refreshing?: boolean, error?: { message: string }|null,
 *   lastUpdated?: string|null, onRefresh: () => void, actions?: import('react').ReactNode,
 *   skeleton?: import('react').ReactNode, errorTitle?: string, children: import('react').ReactNode,
 * }} props
 */
const DashboardShell = ({
  title,
  subtitle,
  documentTitle,
  data,
  loading,
  refreshing = false,
  error,
  lastUpdated,
  onRefresh,
  actions,
  skeleton,
  errorTitle = 'Unable to load this dashboard',
  children,
}) => (
  <PageContainer
    title={title}
    subtitle={subtitle}
    documentTitle={documentTitle ?? (typeof title === 'string' ? title : undefined)}
    actions={
      <>
        {lastUpdated && <span className={styles.updated}>Updated {formatTime(lastUpdated)}</span>}
        <Button variant="outline" icon={RefreshCw} onClick={onRefresh} loading={refreshing}>
          Refresh
        </Button>
        {actions}
      </>
    }
  >
    {loading && (skeleton ?? <DefaultSkeleton />)}
    {!loading && error && !data && (
      <ErrorState title={errorTitle} message={error.message} onRetry={onRefresh} />
    )}
    {data && children}
  </PageContainer>
);

export default DashboardShell;
