import { useMemo } from 'react';
import { PieChart } from 'lucide-react';
import { Card, EmptyState } from '@/components/common';
import { DonutChart } from '@/components/charts';
import { formatMoney, formatMoneyCompact, sumValues } from '../../utils/finance';
import styles from './Finance.module.css';

/** Share of billed revenue by payer (insurers and self-pay). */
const PayerMixCard = ({ payers = [] }) => {
  const total = useMemo(() => sumValues(payers), [payers]);

  return (
    <Card title="Payer Mix" subtitle="Billed revenue by insurer and self-pay">
      {total > 0 ? (
        <div className={styles.donut}>
          <DonutChart
            data={payers}
            size={180}
            centerValue={formatMoneyCompact(total)}
            centerLabel="billed"
            valueFormatter={formatMoney}
            ariaLabel="Revenue by payer"
          />
        </div>
      ) : (
        <EmptyState compact icon={PieChart} title="No billed revenue in this period" />
      )}
    </Card>
  );
};

export default PayerMixCard;
