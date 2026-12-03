import { useMemo } from 'react';
import { Form, Formik } from 'formik';
import { Save } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormCheckbox, FormDatePicker, FormInput, FormSelect } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { medicineSchema } from '@/validations/pharmacyValidation';
import {
  MEDICINE_CATEGORY_OPTIONS,
  MEDICINE_FORM_OPTIONS,
  PHARMACY_MESSAGES,
} from '../pharmacyConstants';
import { useSuppliers } from '../pharmacyHooks';
import { medicineToFormValues } from '../pharmacyUtils';

/**
 * Add or edit a medicine. Pass `medicine` to edit.
 * @param {{ medicine?: object|null, open: boolean, onClose: () => void, onSubmit: (medicine, values) => Promise<any> }} props
 */
const MedicineFormModal = ({ medicine, open, onClose, onSubmit }) => {
  const editing = Boolean(medicine);
  const { suppliers, loading: suppliersLoading, error: suppliersError } = useSuppliers();
  const initialValues = useMemo(() => medicineToFormValues(medicine), [medicine]);
  const supplierOptions = useMemo(
    () => suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name })),
    [suppliers],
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
      size="lg"
      title={editing ? `Edit ${medicine.name}` : 'Add Medicine'}
      description={
        editing
          ? `${medicine.id} · ${medicine.genericName}`
          : 'Add a medicine to the pharmacy formulary.'
      }
      closeOnOverlayClick={false}
    >
      <Formik
        initialValues={initialValues}
        validationSchema={medicineSchema}
        onSubmit={handleSubmit}
        enableReinitialize
      >
        {({ isSubmitting, status }) => (
          <Form noValidate>
            <div className="form-grid">
              <FormInput name="name" label="Brand name" required placeholder="e.g. Amoxil" />
              <FormInput
                name="genericName"
                label="Generic name"
                required
                placeholder="e.g. Amoxicillin"
              />
              <FormSelect
                name="category"
                label="Category"
                required
                placeholder="Select category"
                options={MEDICINE_CATEGORY_OPTIONS}
              />
              <FormSelect
                name="form"
                label="Dosage form"
                required
                placeholder="Select form"
                options={MEDICINE_FORM_OPTIONS}
              />
              <FormInput name="strength" label="Strength" required placeholder="e.g. 500 mg" />
              <FormInput name="manufacturer" label="Manufacturer" />
              <FormSelect
                name="supplierId"
                label="Supplier"
                placeholder="No preferred supplier"
                options={supplierOptions}
                loading={suppliersLoading}
                helperText={suppliersError ? PHARMACY_MESSAGES.SUPPLIERS_FAILED : undefined}
              />
              <FormInput name="batchNumber" label="Batch number" />
              <FormInput
                name="stock"
                label="Units in stock"
                type="number"
                min={0}
                step={1}
                required
                inputMode="numeric"
              />
              <FormInput
                name="reorderLevel"
                label="Reorder level"
                type="number"
                min={0}
                step={1}
                required
                inputMode="numeric"
                helperText="Low-stock alerts trigger at or below this level."
              />
              <FormInput
                name="unitPrice"
                label="Unit price"
                type="number"
                min={0}
                step="0.01"
                required
                inputMode="decimal"
              />
              <FormDatePicker name="expiryDate" label="Expiry date" required />
              <FormInput name="location" label="Storage location" placeholder="e.g. Rack B-4" />
              <FormCheckbox name="requiresPrescription" label="Prescription only (Rx)" />
            </div>
            <FormAlert>{status?.error}</FormAlert>
            <div className="form-actions">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" icon={Save} loading={isSubmitting}>
                {editing ? 'Save changes' : 'Add medicine'}
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default MedicineFormModal;
