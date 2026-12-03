import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { Banknote } from 'lucide-react';
import { Card, StatusBadge } from '@/components/common';
import { ROUTES } from '@/constants/routes';
import ListRows from '../ListRows';
import { buildPaymentRows } from '../../utils/finance';
import styles from './Finance.module.css';

/** Latest payment attempts (successful, pending and failed). */
const RecentPaymentsCard = ({ payments = [], showPaymentsLink = true }) => {
  const items = useMemo(
    () =>
      buildPaymentRows(payments).map(({ amount, status, ...row }) => ({
        ...row,
        trailing: (
          <span className={styles.paymentTrailing}>
            <span className={styles.paymentAmount}>{amount}</span>
            <StatusBadge status={status} size="sm" />
          </span>
        ),
      })),
    [payments],
  );

  return (
    <Card
      title="Recent Payments"
      subtitle="Latest payment activity across all methods"
      actions={
        showPaymentsLink && (
          <Link to={ROUTES.BILLING_PAYMENTS} className={styles.cardLink}>
            All payments
          </Link>
        )
      }
    >
      <ListRows
        items={items}
        label="Recent payments"
        empty={{ icon: Banknote, title: 'No payments yet' }}
      />
    </Card>
  );
};

export default RecentPaymentsCard;
