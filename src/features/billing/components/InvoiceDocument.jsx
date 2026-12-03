import { Hospital } from 'lucide-react';
import clsx from 'clsx';
import { StatusBadge } from '@/components/common';
import { APP_CONFIG } from '@/config/app.config';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDate, formatDateTime } from '@/utils/formatDate';
import { getPaymentMethodLabel, lineTotal } from '../billingUtils';
import styles from './InvoiceDocument.module.css';

const TotalsRow = ({ label, value, className }) => (
  <div className={clsx(styles.totalsRow, className)}>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);

/**
 * Printable invoice layout: hospital header, bill-to, line items, totals and payment history.
 * `window.print()` prints only this element (see the print rules in the stylesheet).
 */
const InvoiceDocument = ({ invoice, payments = [], paymentsLoading = false }) => (
  <article className={styles.document} aria-label={`Invoice ${invoice.invoiceNumber}`}>
    <header className={styles.header}>
      <div className={styles.hospital}>
        <span className={styles.logo} aria-hidden="true">
          <Hospital size={22} />
        </span>
        <div>
          <p className={styles.hospitalName}>{APP_CONFIG.hospitalName}</p>
          <p className={styles.muted}>{APP_CONFIG.tagline}</p>
          <p className={styles.muted}>{APP_CONFIG.supportEmail}</p>
        </div>
      </div>
      <div className={styles.invoiceMeta}>
        <p className={styles.invoiceTitle}>Invoice</p>
        <p className={styles.invoiceNumber}>{invoice.invoiceNumber}</p>
        <StatusBadge status={invoice.status} />
      </div>
    </header>

    <section className={styles.parties}>
      <div>
        <p className={styles.label}>Bill to</p>
        <p className={styles.strong}>{invoice.patientName}</p>
        <p className={styles.muted}>Patient ID: {invoice.patientId}</p>
        <p className={styles.muted}>Department: {invoice.departmentName ?? '—'}</p>
        {invoice.insuranceProvider && (
          <p className={styles.muted}>Insurance: {invoice.insuranceProvider}</p>
        )}
      </div>
      <dl className={styles.dates}>
        <dt>Issued</dt>
        <dd>{formatDate(invoice.issuedAt)}</dd>
        <dt>Due</dt>
        <dd>{formatDate(invoice.dueDate)}</dd>
        <dt>Reference</dt>
        <dd>{invoice.id}</dd>
      </dl>
    </section>

    <section>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <caption className="sr-only">Line items</caption>
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col" className={styles.num}>
                Qty
              </th>
              <th scope="col" className={styles.num}>
                Unit price
              </th>
              <th scope="col" className={styles.num}>
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items?.map((item, index) => (
              <tr key={`${item.description}-${index}`}>
                <td>{item.description}</td>
                <td className={styles.num}>{item.quantity}</td>
                <td className={styles.num}>{formatCurrency(item.unitPrice)}</td>
                <td className={styles.num}>{formatCurrency(lineTotal(item))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>

    <section className={styles.summary}>
      <dl className={styles.totals}>
        <TotalsRow label="Subtotal" value={formatCurrency(invoice.subtotal)} />
        <TotalsRow label="Discount" value={`− ${formatCurrency(invoice.discount ?? 0)}`} />
        <TotalsRow label="Tax" value={formatCurrency(invoice.tax ?? 0)} />
        <TotalsRow label="Total" value={formatCurrency(invoice.total)} className={styles.grand} />
        <TotalsRow label="Paid" value={formatCurrency(invoice.paid)} />
        <TotalsRow
          label="Balance due"
          value={formatCurrency(invoice.balance)}
          className={invoice.balance > 0 ? styles.balanceDue : undefined}
        />
      </dl>
    </section>

    <section>
      <h3 className={styles.sectionTitle}>Payments</h3>
      {paymentsLoading && <p className={styles.muted}>Loading payments…</p>}
      {!paymentsLoading && payments.length === 0 && (
        <p className={styles.muted}>No payments recorded yet.</p>
      )}
      {!paymentsLoading && payments.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className="sr-only">Payments</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Method</th>
                <th scope="col">Reference</th>
                <th scope="col">Status</th>
                <th scope="col" className={styles.num}>
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{formatDateTime(payment.paidAt)}</td>
                  <td>{getPaymentMethodLabel(payment.method)}</td>
                  <td>{payment.reference || '—'}</td>
                  <td>
                    <StatusBadge status={payment.status} size="sm" />
                  </td>
                  <td className={styles.num}>{formatCurrency(payment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>

    {invoice.notes && (
      <section>
        <h3 className={styles.sectionTitle}>Notes</h3>
        <p className={styles.notes}>{invoice.notes}</p>
      </section>
    )}

    <footer className={styles.footer}>
      Thank you for choosing {APP_CONFIG.hospitalName}. For billing enquiries contact{' '}
      {APP_CONFIG.supportEmail}.
    </footer>
  </article>
);

export default InvoiceDocument;
