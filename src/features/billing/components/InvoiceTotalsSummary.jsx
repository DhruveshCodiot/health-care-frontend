import clsx from 'clsx';
import { formatCurrency } from '@/utils/formatCurrency';
import styles from './Billing.module.css';

/** Read-only totals panel. Pass the result of `calculateInvoiceTotals`. */
const InvoiceTotalsSummary = ({ totals }) => (
  <dl className={styles.totals} aria-live="polite" aria-label="Invoice totals">
    <div className={styles.totalsRow}>
      <dt>Subtotal</dt>
      <dd>{formatCurrency(totals.subtotal)}</dd>
    </div>
    <div className={styles.totalsRow}>
      <dt>Discount</dt>
      <dd>− {formatCurrency(totals.discount)}</dd>
    </div>
    <div className={styles.totalsRow}>
      <dt>Tax</dt>
      <dd>{formatCurrency(totals.tax)}</dd>
    </div>
    <div className={clsx(styles.totalsRow, styles.totalsGrand)}>
      <dt>Total</dt>
      <dd>{formatCurrency(totals.total)}</dd>
    </div>
  </dl>
);

export default InvoiceTotalsSummary;
