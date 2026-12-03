import { useMemo } from 'react';
import { Card } from '@/components/common';
import { BarChart } from '@/components/charts';
import { formatNumber } from '@/utils/formatCurrency';
import { AGING_SERIES, formatMoneyCompact, summarizeAging } from '../../utils/finance';
import styles from './Finance.module.css';

/** Open invoice balances grouped by invoice age (a snapshot - independent of the range). */
const ArAgingCard = ({ aging = [] }) => {
  const summary = useMemo(() => summarizeAging(aging), [aging]);

  return (
    <Card title="A/R Aging" subtitle={`${formatNumber(summary.count)} open invoices by age`}>
      <dl className={styles.summaryRow}>
        <div className={styles.summaryItem}>
          <dt className={styles.summaryLabel}>Total A/R</dt>
          <dd className={styles.summaryValue}>{formatMoneyCompact(summary.total)}</dd>
        </div>
        <div className={styles.summaryItem}>
          <dt className={styles.summaryLabel}>Over 90 days</dt>
          <dd className={styles.summaryValue}>
            {formatMoneyCompact(summary.over90)}{' '}
            <span className={styles.cellMuted}>({summary.over90Share}%)</span>
          </dd>
        </div>
      </dl>
      <BarChart
        data={aging}
        xKey="bucket"
        series={AGING_SERIES}
        height={220}
        valueFormatter={formatMoneyCompact}
        ariaLabel="Outstanding balance by invoice age"
      />
    </Card>
  );
};

export default ArAgingCard;
