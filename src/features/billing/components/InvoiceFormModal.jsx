import { useMemo } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import { FilePlus2 } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormDatePicker, FormInput, FormSelect, FormTextarea } from '@/components/form';
import { toInputDate } from '@/utils/formatDate';
import { createInvoiceInitialValues, invoiceSchema } from '@/validations/billingValidation';
import { INVOICE_DEFAULTS } from '../billingConstants';
import { addDays, calculateInvoiceTotals, todayInput } from '../billingUtils';
import InvoiceLineItems from './InvoiceLineItems';
import InvoiceTotalsSummary from './InvoiceTotalsSummary';
import styles from './Billing.module.css';

/** Patient select that also defaults the department to the patient's department. */
const PatientField = ({ patients, options, loading }) => {
  const { setFieldValue } = useFormikContext();
  const handleChange = (event) => {
    const patientId = event.target.value;
    setFieldValue('patientId', patientId);
    const patient = patients.find((candidate) => candidate.id === patientId);
    if (patient?.departmentId) setFieldValue('departmentId', patient.departmentId);
  };
  return (
    <FormSelect
      name="patientId"
      label="Patient"
      placeholder="Select patient"
      options={options}
      loading={loading}
      onChange={handleChange}
      required
    />
  );
};

const LiveTotals = () => {
  const { values } = useFormikContext();
  const totals = useMemo(
    () =>
      calculateInvoiceTotals(values.items, {
        discountPercent: values.discountPercent,
        taxRate: values.taxRate,
      }),
    [values.items, values.discountPercent, values.taxRate],
  );
  return <InvoiceTotalsSummary totals={totals} />;
};

const buildInitialValues = () => {
  const today = new Date();
  return createInvoiceInitialValues({
    today: toInputDate(today),
    dueDate: toInputDate(addDays(today, INVOICE_DEFAULTS.dueInDays)),
    taxRate: INVOICE_DEFAULTS.taxRate,
    discountPercent: INVOICE_DEFAULTS.discountPercent,
  });
};

/**
 * Create-invoice form (remounted on every open, so defaults such as today's date are fresh). `lookups` comes from `useBillingLookups()`;
 * `onSubmit(values, formikHelpers)` performs the API call.
 */
const InvoiceFormModal = ({ open, onClose, onSubmit, lookups }) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Create Invoice"
      description="Bill a patient for services rendered."
    >
      <Formik
        initialValues={buildInitialValues()}
        validationSchema={invoiceSchema}
        onSubmit={onSubmit}
      >
        {({ isSubmitting, status, values }) => (
          <Form noValidate className="stack">
            <section className={styles.formSection} aria-labelledby="invoice-details-heading">
              <h3 id="invoice-details-heading" className={styles.sectionTitle}>
                Details
              </h3>
              <div className="form-grid">
                <PatientField
                  patients={lookups.patients}
                  options={lookups.patientOptions}
                  loading={lookups.loading}
                />
                <FormSelect
                  name="departmentId"
                  label="Department"
                  placeholder="Patient's department"
                  options={lookups.departmentOptions}
                  loading={lookups.loading}
                />
                <FormDatePicker name="issuedAt" label="Issue date" max={todayInput()} required />
                <FormDatePicker name="dueDate" label="Due date" min={values.issuedAt} required />
              </div>
            </section>

            <section className={styles.formSection} aria-labelledby="invoice-items-heading">
              <h3 id="invoice-items-heading" className={styles.sectionTitle}>
                Line items
              </h3>
              <InvoiceLineItems />
            </section>

            <div className={styles.formFooter}>
              <div className="stack">
                <div className={styles.rates}>
                  <FormInput
                    name="discountPercent"
                    type="number"
                    label="Discount (%)"
                    min="0"
                    max="100"
                    step="0.5"
                  />
                  <FormInput
                    name="taxRate"
                    type="number"
                    label="Tax rate (%)"
                    min="0"
                    max="50"
                    step="0.5"
                  />
                </div>
                <FormTextarea
                  name="notes"
                  label="Notes"
                  rows={3}
                  maxLength={500}
                  placeholder="Shown on the invoice"
                />
              </div>
              <LiveTotals />
            </div>

            <FormAlert>{status?.error}</FormAlert>

            <div className="form-actions">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" icon={FilePlus2} loading={isSubmitting}>
                Create Invoice
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default InvoiceFormModal;
