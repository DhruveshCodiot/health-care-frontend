import { useMemo } from 'react';
import { Card, ErrorState, SkeletonCard } from '@/components/common';
import { BarChart, DonutChart } from '@/components/charts';
import { STATUS_META } from '@/constants/status';
import { formatDate } from '@/utils/formatDate';
import styles from './Laboratory.module.css';

const DAILY_SERIES = [
  { key: 'ordered', label: 'Ordered' },
  { key: 'completed', label: 'Reported' },
];
const CATEGORY_SERIES = [{ key: 'count', label: 'Orders' }];

// `YYYY-MM-DD` is a local calendar day: parse it as local time, not UTC.
const dayLabel = (value) => formatDate(`${value}T00:00:00`, 'dayMonth');

/** Laboratory reports: daily volume, status mix and demand by category. */
const LabReports = ({ summary, loading, error, onRetry }) => {
  // Status order is fixed (LAB_STATUS order), so each status always keeps the same colour.
  const statusData = useMemo(
    () =>
      (summary?.byStatus ?? []).map((item) => ({
        name: STATUS_META[item.status]?.label ?? item.status,
        value: item.count,
      })),
    [summary?.byStatus],
  );

  if (loading && !summary) {
    return (
      <div className={styles.reports}>
        <SkeletonCard lines={6} height={320} />
        <SkeletonCard lines={6} height={320} />
      </div>
    );
  }
  if (error && !summary) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (!summary) return null;

  return (
    <div className="stack">
      <div className={styles.reports}>
        <Card title="Tests per day" subtitle="Orders placed vs results reported, last 14 days">
          <BarChart
            data={summary.daily}
            xKey="date"
            series={DAILY_SERIES}
            xFormatter={dayLabel}
            height={280}
            ariaLabel="Lab tests ordered and reported per day"
          />
        </Card>
        <Card title="Orders by status" subtitle="All orders on record">
          <DonutChart data={statusData} centerLabel="Orders" ariaLabel="Lab orders by status" />
        </Card>
      </div>
      <Card title="Demand by category" subtitle="Total orders per test category">
        <BarChart
          data={summary.byCategory}
          xKey="category"
          series={CATEGORY_SERIES}
          layout="vertical"
          height={Math.max(220, summary.byCategory.length * 36)}
          ariaLabel="Lab orders by test category"
        />
      </Card>
    </div>
  );
};

export default LabReports;
