import { useMemo } from 'react';
import { Card } from '@/components/common';
import { AreaChart } from '@/components/charts';
import { REVENUE_TREND_SERIES, formatMoneyCompact, getPeriodFormatter } from '../../utils/finance';

/** Billed revenue vs cash collected per week (30d / 90d) or month (12 months). */
const RevenueTrendCard = ({ trend = [], granularity }) => {
  const xFormatter = useMemo(() => getPeriodFormatter(granularity), [granularity]);

  return (
    <Card
      title="Revenue vs Collections"
      subtitle={`${granularity === 'month' ? 'Monthly' : 'Weekly'} billed revenue and cash collected`}
    >
      <AreaChart
        data={trend}
        xKey="period"
        series={REVENUE_TREND_SERIES}
        height={300}
        valueFormatter={formatMoneyCompact}
        xFormatter={xFormatter}
        ariaLabel="Revenue and collections over time"
      />
    </Card>
  );
};

export default RevenueTrendCard;
