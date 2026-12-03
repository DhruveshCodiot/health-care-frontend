import { useMemo } from 'react';
import { Card } from '@/components/common';
import { LineChart } from '@/components/charts';
import { formatDate } from '@/utils/formatDate';
import {
  OCCUPANCY_TREND_SERIES,
  formatOccupancy,
  formatOccupancyPrecise,
  formatTrendDay,
  getForecastPeak,
} from '../../utils/bedManagement';
import styles from './BedManagement.module.css';

/** 7-day actual occupancy with the forecast the capacity model produced (and 3 days ahead). */
const OccupancyTrendCard = ({ trend = [], currentRate, threshold }) => {
  const peak = useMemo(() => getForecastPeak(trend), [trend]);

  return (
    <Card title="Occupancy Trend & Forecast" subtitle="Last 7 days and the next 3 days">
      <dl className={styles.summaryRow}>
        <div className={styles.summaryItem}>
          <dt className={styles.summaryLabel}>Current</dt>
          <dd className={styles.summaryValue}>{formatOccupancyPrecise(currentRate)}</dd>
        </div>
        {peak && (
          <div className={styles.summaryItem}>
            <dt className={styles.summaryLabel}>Forecast peak</dt>
            <dd className={styles.summaryValue}>
              {formatOccupancyPrecise(peak.forecast)}{' '}
              <span className={styles.cellMuted}>on {formatDate(peak.date, 'dayMonth')}</span>
            </dd>
          </div>
        )}
        <div className={styles.summaryItem}>
          <dt className={styles.summaryLabel}>Alert threshold</dt>
          <dd className={styles.summaryValue}>{formatOccupancy(threshold)}</dd>
        </div>
      </dl>
      <LineChart
        data={trend}
        xKey="date"
        series={OCCUPANCY_TREND_SERIES}
        height={260}
        valueFormatter={formatOccupancy}
        xFormatter={formatTrendDay}
        ariaLabel="Daily bed occupancy, actual versus forecast"
      />
    </Card>
  );
};

export default OccupancyTrendCard;
