import { Building2, Clock, Palmtree, UsersRound } from 'lucide-react';
import { ErrorState, StatCard } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';

/** Headcount KPIs: total, on duty this shift, on leave, departments covered. */
const StaffStats = ({ stats, currentShift, loading, error, onRetry }) => {
  if (error && !stats) {
    return (
      <ErrorState
        compact
        title="Unable to load staff statistics"
        message={error.message}
        onRetry={onRetry}
      />
    );
  }

  return (
    <section className="grid grid-4" aria-label="Staff summary">
      <StatCard
        title="Total staff"
        value={formatNumber(stats?.total)}
        icon={UsersRound}
        tone="primary"
        description={stats ? `${formatNumber(stats.active)} active` : undefined}
        loading={loading}
      />
      <StatCard
        title="On duty now"
        value={formatNumber(stats?.onDuty)}
        icon={Clock}
        tone="success"
        description={
          currentShift ? `${currentShift.label} shift · ${currentShift.hours}` : undefined
        }
        loading={loading}
      />
      <StatCard
        title="On leave"
        value={formatNumber(stats?.onLeave)}
        icon={Palmtree}
        tone="warning"
        description="Approved leave"
        loading={loading}
      />
      <StatCard
        title="Departments"
        value={formatNumber(stats?.departments)}
        icon={Building2}
        tone="purple"
        description="With assigned staff"
        loading={loading}
      />
    </section>
  );
};

export default StaffStats;
