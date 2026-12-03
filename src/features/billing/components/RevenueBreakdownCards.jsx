import { useMemo } from 'react';
import { Card, EmptyState, SkeletonCard } from '@/components/common';
import { BarChart, DonutChart } from '@/components/charts';
import { formatCurrency } from '@/utils/formatCurrency';

const DEPARTMENT_SERIES = [{ key: 'revenue', label: 'Revenue' }];
const compactMoney = (value) => formatCurrency(value, { compact: true });

/** Horizontal bars: department names are long, so categories go on the y-axis. */
export const DepartmentRevenueCard = ({ data = [], loading }) => {
  if (loading) return <SkeletonCard lines={8} height={360} />;
  return (
    <Card title="Revenue by department" subtitle="Billed in the selected period">
      {data.length === 0 ? (
        <EmptyState
          compact
          title="No department revenue"
          description="No invoices were issued in this period."
        />
      ) : (
        <BarChart
          data={data}
          xKey="department"
          series={DEPARTMENT_SERIES}
          layout="vertical"
          height={Math.max(220, data.length * 40)}
          valueFormatter={compactMoney}
          ariaLabel="Revenue by department"
        />
      )}
    </Card>
  );
};

export const PaymentMethodsCard = ({ data = [], loading }) => {
  const total = useMemo(() => data.reduce((sum, item) => sum + item.value, 0), [data]);
  if (loading) return <SkeletonCard lines={8} height={360} />;
  return (
    <Card title="Payment methods" subtitle="Share of collections">
      {data.length === 0 ? (
        <EmptyState
          compact
          title="No collections yet"
          description="Payments received in this period appear here."
        />
      ) : (
        <DonutChart
          data={data}
          size={180}
          centerLabel="Collected"
          centerValue={compactMoney(total)}
          valueFormatter={compactMoney}
          ariaLabel="Collections by payment method"
        />
      )}
    </Card>
  );
};
