import { Building2, CircleCheck, MailPlus, Stethoscope } from 'lucide-react';
import { ErrorState, StatCard } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';

/** Platform KPIs: tenants, active, awaiting first sign-in, clinics. */
const TenantStats = ({ stats, loading, error, onRetry }) => {
  if (error && !stats) {
    return <ErrorState compact message={error.message} onRetry={onRetry} />;
  }
  const value = (key) => (stats ? formatNumber(stats[key]) : '—');
  return (
    <section className="grid grid-4" aria-label="Tenant metrics">
      <StatCard
        title="Tenants"
        value={value('total')}
        icon={Building2}
        tone="primary"
        loading={loading}
        description={stats ? `${formatNumber(stats.suspended)} suspended` : undefined}
      />
      <StatCard
        title="Active"
        value={value('active')}
        icon={CircleCheck}
        tone="success"
        loading={loading}
        description="Admin has signed in"
      />
      <StatCard
        title="Invited"
        value={value('invited')}
        icon={MailPlus}
        tone="info"
        loading={loading}
        description="Awaiting first sign-in"
      />
      <StatCard
        title="Clinics"
        value={value('clinics')}
        icon={Stethoscope}
        tone="purple"
        loading={loading}
        description="Across all tenants"
      />
    </section>
  );
};

export default TenantStats;
