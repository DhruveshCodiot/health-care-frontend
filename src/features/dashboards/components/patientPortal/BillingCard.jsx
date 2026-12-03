import { useId, useMemo } from 'react';
import clsx from 'clsx';
import { CreditCard } from 'lucide-react';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import { formatCurrency } from '@/utils/formatCurrency';
import { buildBillingRows } from '../../utils/patientPortal';
import styles from './PatientPortal.module.css';

/**
 * Balance due and payment history. Paying is a patient action, so the button is disabled here.
 * @param {{ billing: object }} props
 */
const BillingCard = ({ billing }) => {
  const rows = useMemo(() => buildBillingRows(billing), [billing]);
  const hintId = useId();
  const hasBalance = billing.balanceDue > 0;

  return (
    <Card title="Billing Summary">
      <div className={styles.balance}>
        <span className={styles.muted}>Balance due</span>
        <span className={clsx(styles.balanceValue, hasBalance && styles.balanceDue)}>
          {formatCurrency(billing.balanceDue)}
        </span>
        {billing.overdueInvoices > 0 && (
          <span className={styles.overdue}>Includes an overdue statement</span>
        )}
      </div>
      <dl className={styles.billingRows}>
        {rows.map((row) => (
          <div key={row.key} className={styles.billingRow}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <Button icon={CreditCard} fullWidth disabled aria-describedby={hintId}>
        Pay now
      </Button>
      <p id={hintId} className={styles.hint}>
        Payments are disabled in the staff preview.
      </p>
    </Card>
  );
};

export default BillingCard;
