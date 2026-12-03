import { StatCard } from '@/components/common';

/** Row of KPI cards. `stats` comes from `buildBillingStats` / `buildPaymentStats`. */
const BillingStatCards = ({ stats, loading }) => (
  <div className="grid grid-4">
    {stats.map(({ key, ...stat }) => (
      <StatCard key={key} {...stat} loading={loading} />
    ))}
  </div>
);

export default BillingStatCards;
