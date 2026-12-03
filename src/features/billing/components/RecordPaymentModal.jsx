import { useMemo } from 'react';
import { Form, Formik } from 'formik';
import { CreditCard } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormDatePicker, FormInput, FormSelect, FormTextarea } from '@/components/form';
import { formatCurrency } from '@/utils/formatCurrency';
import { createPaymentInitialValues, createPaymentSchema } from '@/validations/billingValidation';
import { PAYMENT_METHOD_OPTIONS } from '../billingConstants';
import { todayInput } from '../billingUtils';
import styles from './Billing.module.css';

const FORM_ID = 'record-payment-form';

/**
 * Record a payment against an invoice. `onSubmit(values, formikHelpers)` performs the API call;
 * the amount is capped at the outstanding balance on the client and the server.
 */
const RecordPaymentModal = ({ invoice, open, onClose, onSubmit }) => {
  const balance = invoice?.balance ?? 0;
  const schema = useMemo(() => createPaymentSchema(balance), [balance]);
  const initialValues = useMemo(
    () => createPaymentInitialValues({ balance, today: todayInput() }),
    [balance],
  );

  if (!invoice) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Payment"
      description={`Invoice ${invoice.invoiceNumber}`}
    >
      <dl className={styles.invoiceSummary}>
        <div className={styles.summaryWide}>
          <dt>Patient</dt>
          <dd>
            {invoice.patientName} · {invoice.patientId}
          </dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{formatCurrency(invoice.total)}</dd>
        </div>
        <div>
          <dt>Paid</dt>
          <dd>{formatCurrency(invoice.paid)}</dd>
        </div>
        <div>
          <dt>Balance</dt>
          <dd>{formatCurrency(balance)}</dd>
        </div>
      </dl>

      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={onSubmit}>
        {({ isSubmitting, status }) => (
          <Form id={FORM_ID} noValidate>
            <div className="form-grid">
              <FormInput
                name="amount"
                type="number"
                label="Amount"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                max={balance}
                helperText={`Up to ${formatCurrency(balance)}`}
                required
              />
              <FormSelect
                name="method"
                label="Payment method"
                options={PAYMENT_METHOD_OPTIONS}
                required
              />
              <FormInput
                name="reference"
                label="Reference"
                placeholder="Transaction or receipt number"
              />
              <FormDatePicker name="paidAt" label="Payment date" max={todayInput()} required />
              <div className="span-2">
                <FormTextarea
                  name="notes"
                  label="Notes"
                  rows={2}
                  placeholder="Optional internal note"
                />
              </div>
            </div>

            <FormAlert>{status?.error}</FormAlert>

            <div className="form-actions">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" icon={CreditCard} loading={isSubmitting}>
                Record Payment
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default RecordPaymentModal;
