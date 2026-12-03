import { CircleCheck, FlaskConical, Hourglass, TriangleAlert } from 'lucide-react';
import { ErrorState, StatCard } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';

/** Laboratory work-queue KPIs. */
const LabStats = ({ summary, loading, error, onRetry }) => {
  if (error && !summary) {
    return (
      <ErrorState
        compact
        title="Laboratory summary unavailable"
        message={error.message}
        onRetry={onRetry}
      />
    );
  }
  const isLoading = loading && !summary;

  return (
    <div className="grid grid-4">
      <StatCard
        title="Pending"
        value={formatNumber(summary?.pending)}
        description={summary ? `${formatNumber(summary.statOpen)} STAT orders open` : undefined}
        icon={Hourglass}
        tone="warning"
        loading={isLoading}
      />
      <StatCard
        title="Processing"
        value={formatNumber(summary?.processing)}
        description="Samples in analysis"
        icon={FlaskConical}
        tone="info"
        loading={isLoading}
      />
      <StatCard
        title="Completed Today"
        value={formatNumber(summary?.completedToday)}
        description={summary ? `${formatNumber(summary.orderedToday)} ordered today` : undefined}
        icon={CircleCheck}
        tone="success"
        loading={isLoading}
      />
      <StatCard
        title="Critical"
        value={formatNumber(summary?.critical)}
        description={summary ? `${formatNumber(summary.criticalToday)} flagged today` : undefined}
        icon={TriangleAlert}
        tone="danger"
        loading={isLoading}
      />
    </div>
  );
};

export default LabStats;
