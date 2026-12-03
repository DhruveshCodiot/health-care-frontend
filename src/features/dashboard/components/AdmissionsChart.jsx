import { useMemo } from 'react';
import Card from '@/components/common/Card';
import ErrorState from '@/components/common/ErrorState';
import Skeleton from '@/components/common/Skeleton';
import Tabs from '@/components/common/Tabs';
import { AreaChart } from '@/components/charts';
import { APP_CONFIG } from '@/config/app.config';
import { formatNumber } from '@/utils/formatCurrency';
import { getTrendLabelFormatter, summarizeTrend } from '../dashboardSelectors';
import styles from './Dashboard.module.css';

const SERIES = [
  { key: 'admissions', label: 'Admissions' },
  { key: 'discharges', label: 'Discharges' },
];

const RANGE_TABS = APP_CONFIG.dashboardRanges.map(({ value, label }) => ({ key: value, label }));

const AdmissionsChart = ({ data, range, loading, error, onRangeChange }) => {
  const totals = useMemo(() => summarizeTrend(data), [data]);
  const xFormatter = useMemo(() => getTrendLabelFormatter(range), [range]);
  const rangeLabel = RANGE_TABS.find((tab) => tab.key === range)?.label ?? '';

  return (
    <Card
      title="Admissions & Discharges"
      subtitle={`Patient flow · last ${rangeLabel.toLowerCase()}`}
      actions={
        <Tabs
          tabs={RANGE_TABS}
          active={range}
          onChange={onRangeChange}
          variant="pills"
          withPanels={false}
          label="Time range"
        />
      }
    >
      <div className={styles.chartSummary}>
        <div>
          <span className={styles.summaryValue}>{formatNumber(totals.admissions)}</span>
          <span className={styles.summaryLabel}>Admissions</span>
        </div>
        <div>
          <span className={styles.summaryValue}>{formatNumber(totals.discharges)}</span>
          <span className={styles.summaryLabel}>Discharges</span>
        </div>
      </div>
      {error ? (
        <ErrorState compact message={error.message} onRetry={() => onRangeChange(range)} />
      ) : loading && data.length === 0 ? (
        <Skeleton height={280} radius="var(--radius-md)" />
      ) : (
        <div className={loading ? styles.chartLoading : undefined}>
          <AreaChart
            data={data}
            xKey="label"
            series={SERIES}
            height={280}
            xFormatter={xFormatter}
            valueFormatter={formatNumber}
            ariaLabel={`Admissions and discharges, last ${rangeLabel}`}
          />
        </div>
      )}
    </Card>
  );
};

export default AdmissionsChart;
