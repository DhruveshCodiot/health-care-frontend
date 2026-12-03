import { CalendarClock, ClipboardList, PackageMinus, Pill } from 'lucide-react';
import { ErrorState, StatCard } from '@/components/common';
import { formatCurrency, formatNumber } from '@/utils/formatCurrency';

/** Pharmacy dashboard widgets: Total Medicines, Low Stock, Expiring Soon, Today's Prescriptions. */
const PharmacyStats = ({ summary, loading, error, onRetry }) => {
  if (error && !summary) {
    return (
      <ErrorState
        compact
        title="Pharmacy summary unavailable"
        message={error.message}
        onRetry={onRetry}
      />
    );
  }
  const isLoading = loading && !summary;

  return (
    <div className="grid grid-4">
      <StatCard
        title="Total Medicines"
        value={formatNumber(summary?.totalMedicines)}
        description={
          summary
            ? `Stock value ${formatCurrency(summary.inventoryValue, { compact: true })}`
            : undefined
        }
        icon={Pill}
        tone="primary"
        loading={isLoading}
      />
      <StatCard
        title="Low Stock"
        value={formatNumber(summary?.lowStock)}
        description={summary ? `${formatNumber(summary.outOfStock)} out of stock` : undefined}
        icon={PackageMinus}
        tone="warning"
        loading={isLoading}
      />
      <StatCard
        title="Expiring Soon"
        value={formatNumber(summary?.expiringSoon)}
        description={summary ? `${formatNumber(summary.expired)} already expired` : undefined}
        icon={CalendarClock}
        tone="danger"
        loading={isLoading}
      />
      <StatCard
        title="Today's Prescriptions"
        value={formatNumber(summary?.todaysPrescriptions)}
        description={
          summary ? `${formatNumber(summary.pendingPrescriptions)} awaiting dispensing` : undefined
        }
        icon={ClipboardList}
        tone="accent"
        loading={isLoading}
      />
    </div>
  );
};

export default PharmacyStats;
