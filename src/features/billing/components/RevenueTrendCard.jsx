import { useCallback } from 'react';
import { Card, EmptyState, SkeletonCard } from '@/components/common';
import { AreaChart } from '@/components/charts';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatTrendLabel } from '../billingUtils';

const SERIES = [
  { key: 'billed', label: 'Billed' },
  { key: 'collected', label: 'Collected' },
];

const compactMoney = (value) => formatCurrency(value, { compact: true });

/** Billed vs collected over the selected range (weekly buckets, monthly for 1 year). */
const RevenueTrendCard = ({ data = [], granularity, loading }) => {
  const xFormatter = useCallback((value) => formatTrendLabel(value, granularity), [granularity]);

  if (loading) return <SkeletonCard lines={8} height={360} />;

  return (
    <Card
      title="Revenue trend"
      subtitle={
        granularity === 'month' ? 'Monthly billed vs collected' : 'Weekly billed vs collected'
      }
    >
      {data.length === 0 ? (
        <EmptyState
          compact
          title="No revenue in this period"
          description="Try a longer time range."
        />
      ) : (
        <AreaChart
          data={data}
          xKey="label"
          series={SERIES}
          height={290}
          valueFormatter={compactMoney}
          xFormatter={xFormatter}
          ariaLabel="Revenue trend, billed versus collected"
        />
      )}
    </Card>
  );
};

export default RevenueTrendCard;
