import { useMemo } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import { ArrowRightLeft } from 'lucide-react';
import { Button, ErrorState, Modal, Skeleton } from '@/components/common';
import { FormAlert, FormSelect, FormTextarea } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { transferSchema } from '@/validations/admissionValidation';
import { ADMISSION_MESSAGES } from '../admissionConstants';
import { useAdmissionLookups, useAvailableBeds } from '../admissionHooks';
import { bedOptionLabel, doctorsForDepartment, toOptions } from '../admissionUtils';
import AdmissionContext from './AdmissionContext';
import styles from './Admissions.module.css';

const TransferFields = ({ admission, departments, doctors }) => {
  const { values, setFieldValue } = useFormikContext();
  const { beds, loading, error } = useAvailableBeds(values.departmentId, {
    excludeBedId: admission.bedId,
  });
  const departmentOptions = useMemo(() => toOptions(departments), [departments]);
  const bedOptions = useMemo(() => toOptions(beds, bedOptionLabel), [beds]);
  const doctorOptions = useMemo(
    () =>
      toOptions(
        doctorsForDepartment(doctors, values.departmentId),
        (doctor) => `${doctor.name} · ${doctor.specialization}`,
      ),
    [doctors, values.departmentId],
  );

  const bedHelper = error
    ? ADMISSION_MESSAGES.BEDS_FAILED
    : values.departmentId && !loading && beds.length === 0
      ? ADMISSION_MESSAGES.NO_BEDS
      : undefined;

  return (
    <div className="form-grid">
      <FormSelect
        name="departmentId"
        label="Target department"
        required
        placeholder="Select department"
        options={departmentOptions}
        onChange={(event) => {
          setFieldValue('departmentId', event.target.value);
          setFieldValue('bedId', '');
          setFieldValue('doctorId', '');
        }}
      />
      <FormSelect
        name="bedId"
        label="Target bed"
        required
        placeholder={values.departmentId ? 'Select bed' : 'Select a department first'}
        options={bedOptions}
        loading={loading}
        disabled={!values.departmentId}
        helperText={bedHelper}
      />
      <FormSelect
        name="doctorId"
        label="Receiving doctor"
        placeholder={`Keep ${admission.doctorName}`}
        options={doctorOptions}
        containerClassName="span-2"
      />
      <div className="span-2">
        <FormTextarea name="reason" label="Reason for transfer" required rows={3} maxLength={300} />
      </div>
    </div>
  );
};

/**
 * Move an inpatient to another ward/bed. The previous bed goes to housekeeping.
 * @param {{ admission: object, open: boolean, onClose: () => void, onSubmit: (admission, values) => Promise<any> }} props
 */
const TransferModal = ({ admission, open, onClose, onSubmit }) => {
  const lookups = useAdmissionLookups();
  const initialValues = useMemo(
    () => ({ departmentId: admission.departmentId, bedId: '', doctorId: '', reason: '' }),
    [admission.departmentId],
  );

  const handleSubmit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      await onSubmit(admission, values);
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
      title="Transfer patient"
      description="Move the patient to another ward or bed."
      closeOnOverlayClick={false}
    >
      <AdmissionContext admission={admission} />
      {lookups.loading && (
        <div className={styles.loading} aria-busy="true" aria-label="Loading form">
          <Skeleton height={38} count={2} />
        </div>
      )}
      {!lookups.loading && lookups.error && (
        <ErrorState
          compact
          title={ADMISSION_MESSAGES.LOOKUPS_FAILED}
          message={lookups.error.message}
          onRetry={lookups.retry}
        />
      )}
      {!lookups.loading && !lookups.error && (
        <Formik
          initialValues={initialValues}
          validationSchema={transferSchema}
          onSubmit={handleSubmit}
        >
          {({ isSubmitting, status }) => (
            <Form noValidate>
              <TransferFields
                admission={admission}
                departments={lookups.departments}
                doctors={lookups.doctors}
              />
              <FormAlert>{status?.error}</FormAlert>
              <div className="form-actions">
                <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" icon={ArrowRightLeft} loading={isSubmitting}>
                  Transfer patient
                </Button>
              </div>
            </Form>
          )}
        </Formik>
      )}
    </Modal>
  );
};

export default TransferModal;
