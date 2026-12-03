import { useMemo } from 'react';
import { Form, Formik } from 'formik';
import { PackagePlus } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormDatePicker, FormInput, FormSelect } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { formatNumber } from '@/utils/formatCurrency';
import { formatDate, toInputDate } from '@/utils/formatDate';
import { restockSchema } from '@/validations/pharmacyValidation';
import { PHARMACY_MESSAGES } from '../pharmacyConstants';
import { useSuppliers } from '../pharmacyHooks';
import { suggestedRestockQuantity } from '../pharmacyUtils';
import styles from './Pharmacy.module.css';

const tomorrow = () => toInputDate(new Date(Date.now() + 24 * 60 * 60 * 1000));

/**
 * Receive a new batch for a medicine.
 * @param {{ medicine: object, open: boolean, onClose: () => void, onSubmit: (medicine, values) => Promise<any> }} props
 */
const RestockModal = ({ medicine, open, onClose, onSubmit }) => {
  const { suppliers, loading: suppliersLoading, error: suppliersError } = useSuppliers();
  const supplierOptions = useMemo(
    () => suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name })),
    [suppliers],
  );
  const initialValues = useMemo(
    () => ({
      quantity: suggestedRestockQuantity(medicine),
      batchNumber: '',
      expiryDate: '',
      supplierId: medicine.supplierId ?? '',
    }),
    [medicine],
  );

  const handleSubmit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      await onSubmit(medicine, values);
      onClose();
    } catch (error) {
      applyApiErrorsToForm(error, helpers);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Restock ${medicine.name}`}
      description={`${medicine.genericName} · ${medicine.strength}`}
      closeOnOverlayClick={false}
    >
      <dl className={styles.context}>
        <div>
          <dt>In stock</dt>
          <dd>{formatNumber(medicine.stock)}</dd>
        </div>
        <div>
          <dt>Reorder level</dt>
          <dd>{formatNumber(medicine.reorderLevel)}</dd>
        </div>
        <div>
          <dt>Current expiry</dt>
          <dd>{formatDate(medicine.expiryDate)}</dd>
        </div>
      </dl>
      <Formik
        initialValues={initialValues}
        validationSchema={restockSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, status }) => (
          <Form noValidate>
            <div className="form-grid">
              <FormInput
                name="quantity"
                label="Quantity received"
                type="number"
                min={1}
                step={1}
                required
                inputMode="numeric"
              />
              <FormInput
                name="batchNumber"
                label="Batch number"
                required
                placeholder="e.g. B24K1290"
              />
              <FormDatePicker
                name="expiryDate"
                label="Batch expiry date"
                required
                min={tomorrow()}
              />
              <FormSelect
                name="supplierId"
                label="Supplier"
                placeholder="Not specified"
                options={supplierOptions}
                loading={suppliersLoading}
                helperText={suppliersError ? PHARMACY_MESSAGES.SUPPLIERS_FAILED : undefined}
              />
            </div>
            {medicine.isExpired && (
              <p className="text-muted">
                Expired units on hand are written off when the new batch is received.
              </p>
            )}
            <FormAlert>{status?.error}</FormAlert>
            <div className="form-actions">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" icon={PackagePlus} loading={isSubmitting}>
                Restock
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default RestockModal;
