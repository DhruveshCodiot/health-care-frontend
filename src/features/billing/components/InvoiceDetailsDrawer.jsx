import { useEffect, useRef } from 'react';
import { CreditCard, Printer } from 'lucide-react';
import { Button, Drawer, ErrorState, Skeleton } from '@/components/common';
import { useInvoiceDetails } from '../billingHooks';
import { canAcceptPayment } from '../billingUtils';
import InvoiceDocument from './InvoiceDocument';

const PRINT_CLASS = 'printing-invoice';

/** Print just the invoice: the print stylesheet only hides the rest of the page while this class is set. */
const printInvoice = () => {
  const { body } = document;
  const cleanup = () => {
    body.classList.remove(PRINT_CLASS);
    window.removeEventListener('afterprint', cleanup);
  };
  body.classList.add(PRINT_CLASS);
  window.addEventListener('afterprint', cleanup);
  window.print();
};

const DetailsSkeleton = () => (
  <div className="stack" aria-busy="true" aria-label="Loading invoice">
    <Skeleton height={48} />
    <Skeleton height={16} width="60%" />
    <Skeleton height={140} />
    <Skeleton height={90} width="50%" />
  </div>
);

/**
 * Invoice details in a slide-over, laid out as a printable invoice.
 * `onRecordPayment(invoice)` is optional; omit it to hide the action (e.g. no permission).
 */
const InvoiceDetailsDrawer = ({ invoiceId, open, onClose, onRecordPayment }) => {
  const { invoice, loading, error, reload, payments, paymentsLoading, reloadPayments } =
    useInvoiceDetails(open ? invoiceId : null);

  // Re-sync the payment history when the open invoice's paid amount changes (e.g. after recording a payment).
  const versionRef = useRef(null);
  useEffect(() => {
    if (!invoice) return;
    const version = `${invoice.id}:${invoice.paid}`;
    if (versionRef.current?.startsWith(`${invoice.id}:`) && versionRef.current !== version)
      reloadPayments();
    versionRef.current = version;
  }, [invoice, reloadPayments]);

  const showPaymentAction = Boolean(onRecordPayment) && canAcceptPayment(invoice);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size="lg"
      title={invoice ? `Invoice ${invoice.invoiceNumber}` : 'Invoice details'}
      subtitle={invoice?.patientName}
      footer={
        invoice && (
          <>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button variant="outline" icon={Printer} onClick={printInvoice}>
              Print
            </Button>
            {showPaymentAction && (
              <Button icon={CreditCard} onClick={() => onRecordPayment(invoice)}>
                Record Payment
              </Button>
            )}
          </>
        )
      }
    >
      {loading && !invoice && <DetailsSkeleton />}
      {error && !invoice && <ErrorState message={error.message} onRetry={reload} />}
      {invoice && (
        <InvoiceDocument invoice={invoice} payments={payments} paymentsLoading={paymentsLoading} />
      )}
    </Drawer>
  );
};

export default InvoiceDetailsDrawer;
