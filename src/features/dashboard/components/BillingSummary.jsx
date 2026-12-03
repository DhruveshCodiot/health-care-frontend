import { useMemo } from 'react';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Clock, Receipt } from 'lucide-react';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import ProgressBar from '@/components/common/ProgressBar';
import { ROUTES } from '@/constants/routes';
import { formatCurrency, formatNumber } from '@/utils/formatCurrency';
import styles from './Dashboard.module.css';

const buildMetrics = (summary) => [
  {
    key: 'billed',
    label: 'Total Billed',
    value: summary.totalBilled,
    icon: Receipt,
    tone: 'primary',
  },
  {
    key: 'collected',
    label: 'Collected',
    value: summary.collected,
    icon: CheckCircle2,
    tone: 'success',
  },
  {
    key: 'outstanding',
    label: 'Outstanding',
    value: summary.outstanding,
    icon: Clock,
    tone: 'warning',
  },
  { key: 'overdue', label: 'Overdue', value: summary.overdue, icon: AlertTriangle, tone: 'danger' },
];

const BillingSummary = ({ summary }) => {
  const metrics = useMemo(() => (summary ? buildMetrics(summary) : []), [summary]);
  if (!summary) return null;

  return (
    <Card
      title="Billing Summary"
      subtitle={`${summary.period} · ${formatNumber(summary.invoiceCount)} invoices`}
      actions={
        <Button size="sm" variant="ghost" to={ROUTES.BILLING}>
          Open billing
        </Button>
      }
    >
      <div className={styles.billingGrid}>
        {metrics.map(({ key, label, value, icon: Icon, tone }) => (
          <div key={key} className={styles.billingMetric}>
            <span className={clsx(styles.billingIcon, styles[`tone-${tone}`])} aria-hidden="true">
              <Icon size={18} />
            </span>
            <div>
              <p className={styles.billingLabel}>{label}</p>
              <p className={styles.billingValue}>{formatCurrency(value)}</p>
            </div>
          </div>
        ))}
      </div>
      <div className={styles.collection}>
        <ProgressBar
          value={summary.collectionRate}
          max={100}
          variant="success"
          label="Collection rate"
          showValue
        />
      </div>
    </Card>
  );
};

export default BillingSummary;
