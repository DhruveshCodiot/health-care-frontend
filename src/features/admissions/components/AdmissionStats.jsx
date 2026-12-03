import { BedDouble, Clock, LogIn, LogOut } from 'lucide-react';
import { ErrorState, StatCard } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';
import { formatLengthOfStay } from '../admissionUtils';

/** Census KPIs for the admissions page. */
const AdmissionStats = ({ summary, loading, error, onRetry }) => {
  if (error && !summary) {
    return (
      <ErrorState compact title="Census unavailable" message={error.message} onRetry={onRetry} />
    );
  }

  return (
    <div className="grid grid-4">
      <StatCard
        title="Current Inpatients"
        value={formatNumber(summary?.currentInpatients)}
        description={
          summary ? `${formatNumber(summary.emergencyInpatients)} via emergency` : undefined
        }
        icon={BedDouble}
        tone="primary"
        loading={loading && !summary}
      />
      <StatCard
        title="Admissions Today"
        value={formatNumber(summary?.admissionsToday)}
        description="Since midnight"
        icon={LogIn}
        tone="accent"
        loading={loading && !summary}
      />
      <StatCard
        title="Discharges Today"
        value={formatNumber(summary?.dischargesToday)}
        description={
          summary ? `${formatNumber(summary.transfersToday)} ward transfers today` : undefined
        }
        icon={LogOut}
        tone="success"
        loading={loading && !summary}
      />
      <StatCard
        title="Avg Length of Stay"
        value={formatLengthOfStay(summary?.averageLengthOfStay)}
        description="Discharges, last 30 days"
        icon={Clock}
        tone="purple"
        loading={loading && !summary}
      />
    </div>
  );
};

export default AdmissionStats;
