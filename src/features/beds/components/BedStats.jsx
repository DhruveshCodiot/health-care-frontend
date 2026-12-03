import { BedDouble, CircleCheck, User, Wrench } from 'lucide-react';
import { ErrorState, StatCard } from '@/components/common';
import { BED_STATUS } from '@/constants/status';
import { formatNumber, formatPercent } from '@/utils/formatCurrency';

const StatsError = ({ error, onRetry }) => (
  <ErrorState compact title="Bed summary unavailable" message={error.message} onRetry={onRetry} />
);

/** Headline bed counts. */
const BedStats = ({ summary, loading, error, onRetry }) => {
  if (error && !summary) return <StatsError error={error} onRetry={onRetry} />;
  const isLoading = loading && !summary;
  const unavailable = summary
    ? summary[BED_STATUS.RESERVED] + summary[BED_STATUS.CLEANING] + summary[BED_STATUS.MAINTENANCE]
    : null;

  return (
    <div className="grid grid-4">
      <StatCard
        title="Total Beds"
        value={formatNumber(summary?.total)}
        description={summary ? `${summary.byWard.length} inpatient wards` : undefined}
        icon={BedDouble}
        tone="primary"
        loading={isLoading}
      />
      <StatCard
        title="Occupied"
        value={formatNumber(summary?.[BED_STATUS.OCCUPIED])}
        description={
          summary ? `${formatPercent(summary.occupancyRate, { decimals: 0 })} occupancy` : undefined
        }
        icon={User}
        tone="info"
        loading={isLoading}
      />
      <StatCard
        title="Available"
        value={formatNumber(summary?.[BED_STATUS.AVAILABLE])}
        description="Ready for admission"
        icon={CircleCheck}
        tone="success"
        loading={isLoading}
      />
      <StatCard
        title="Reserved / Cleaning / Maintenance"
        value={formatNumber(unavailable)}
        description={
          summary
            ? `${summary[BED_STATUS.RESERVED]} reserved · ${summary[BED_STATUS.CLEANING]} cleaning · ${summary[BED_STATUS.MAINTENANCE]} maintenance`
            : undefined
        }
        icon={Wrench}
        tone="warning"
        loading={isLoading}
      />
    </div>
  );
};

export default BedStats;
