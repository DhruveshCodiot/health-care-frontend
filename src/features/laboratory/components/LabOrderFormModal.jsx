import { useMemo } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import { FlaskConical } from 'lucide-react';
import { Button, ErrorState, Modal, Skeleton } from '@/components/common';
import { FormAlert, FormRadio, FormSelect, FormTextarea } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { formatCurrency } from '@/utils/formatCurrency';
import { labOrderSchema } from '@/validations/laboratoryValidation';
import { LAB_MESSAGES, LAB_PRIORITY, LAB_PRIORITY_OPTIONS } from '../laboratoryConstants';
import { useLabOrderLookups } from '../laboratoryHooks';
import { formatTurnaround } from '../laboratoryUtils';
import styles from './Laboratory.module.css';

const INITIAL_VALUES = {
  patientId: '',
  doctorId: '',
  testId: '',
  priority: LAB_PRIORITY.ROUTINE,
  notes: '',
};

const TestHelper = ({ tests }) => {
  const { values } = useFormikContext();
  const test = tests.find((item) => item.id === values.testId);
  if (!test) return null;
  return (
    <p className="text-muted">
      {test.sampleType} · turnaround {formatTurnaround(test.turnaroundHours)} ·{' '}
      {formatCurrency(test.price)}
    </p>
  );
};

/**
 * Order a laboratory test.
 * @param {{ open: boolean, onClose: () => void, onSubmit: (values) => Promise<any> }} props
 */
const LabOrderFormModal = ({ open, onClose, onSubmit }) => {
  const lookups = useLabOrderLookups();
  const patientOptions = useMemo(
    () =>
      lookups.patients.map((patient) => ({
        value: patient.id,
        label: `${patient.name} · ${patient.id}`,
      })),
    [lookups.patients],
  );
  const doctorOptions = useMemo(
    () => lookups.doctors.map((doctor) => ({ value: doctor.id, label: doctor.name })),
    [lookups.doctors],
  );
  const testOptions = useMemo(
    () => lookups.tests.map((test) => ({ value: test.id, label: `${test.name} (${test.code})` })),
    [lookups.tests],
  );

  const handleSubmit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      applyApiErrorsToForm(error, helpers);
    }
  };

  const renderBody = () => {
    if (lookups.loading) {
      return (
        <div className={styles.loading} aria-busy="true" aria-label="Loading form">
          <Skeleton height={38} count={3} />
        </div>
      );
    }
    if (lookups.error) {
      return (
        <ErrorState
          compact
          title={LAB_MESSAGES.LOOKUPS_FAILED}
          message={lookups.error.message}
          onRetry={lookups.retry}
        />
      );
    }
    return (
      <Formik
        initialValues={INITIAL_VALUES}
        validationSchema={labOrderSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, status }) => (
          <Form noValidate>
            <div className="form-grid">
              <FormSelect
                name="patientId"
                label="Patient"
                required
                placeholder="Select patient"
                options={patientOptions}
              />
              <FormSelect
                name="doctorId"
                label="Requesting doctor"
                required
                placeholder="Select doctor"
                options={doctorOptions}
              />
              <div className="span-2">
                <FormSelect
                  name="testId"
                  label="Test"
                  required
                  placeholder="Select test"
                  options={testOptions}
                />
                <TestHelper tests={lookups.tests} />
              </div>
              <div className="span-2">
                <FormRadio
                  name="priority"
                  label="Priority"
                  required
                  options={LAB_PRIORITY_OPTIONS}
                />
              </div>
              <div className="span-2">
                <FormTextarea
                  name="notes"
                  label="Clinical notes"
                  rows={3}
                  maxLength={500}
                  placeholder="Relevant history, fasting status, specimen instructions"
                />
              </div>
            </div>
            <FormAlert>{status?.error}</FormAlert>
            <div className="form-actions">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" icon={FlaskConical} loading={isSubmitting}>
                Place order
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="New Lab Order"
      description="Request a laboratory test for a patient."
      closeOnOverlayClick={false}
    >
      {renderBody()}
    </Modal>
  );
};

export default LabOrderFormModal;
