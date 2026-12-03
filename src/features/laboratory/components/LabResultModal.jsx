import { useMemo } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import { ClipboardCheck } from 'lucide-react';
import { Button, ErrorState, Modal, Skeleton } from '@/components/common';
import { FormAlert, FormCheckbox, FormInput, FormTextarea } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { formatDateTime } from '@/utils/formatDate';
import { createLabResultSchema } from '@/validations/laboratoryValidation';
import { LAB_MESSAGES } from '../laboratoryConstants';
import { useLabOrder } from '../laboratoryHooks';
import { flagValue, formatRange, resultFormValues } from '../laboratoryUtils';
import { ResultFlagBadge } from './LabBadges';
import styles from './Laboratory.module.css';

/** Numeric input with a live reference-range flag. */
const ResultField = ({ parameter }) => {
  const { values } = useFormikContext();
  const flag = flagValue(parameter, values[parameter.key]);
  const label = parameter.unit ? `${parameter.name} (${parameter.unit})` : parameter.name;
  return (
    <div className={styles.resultField}>
      <FormInput
        name={parameter.key}
        label={label}
        type="number"
        step="any"
        inputMode="decimal"
        required
        helperText={`Reference ${formatRange(parameter.low, parameter.high, parameter.unit)}`}
      />
      <div className={styles.resultFlag} aria-live="polite">
        <ResultFlagBadge flag={flag} />
      </div>
    </div>
  );
};

const ResultForm = ({ order, onClose, onSubmit }) => {
  const parameters = useMemo(() => order.test?.parameters ?? [], [order.test]);
  const schema = useMemo(() => createLabResultSchema(parameters), [parameters]);
  const initialValues = useMemo(() => resultFormValues(parameters), [parameters]);

  const handleSubmit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      await onSubmit(order, parameters, values);
      onClose();
    } catch (error) {
      applyApiErrorsToForm(error, helpers);
    }
  };

  return (
    <Formik initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit}>
      {({ isSubmitting, status }) => (
        <Form noValidate>
          <div className="form-grid">
            {parameters.map((parameter) => (
              <ResultField key={parameter.key} parameter={parameter} />
            ))}
            <div className="span-2">
              <FormTextarea name="notes" label="Interpretation / notes" rows={3} maxLength={1000} />
            </div>
            <div className="span-2">
              <FormCheckbox
                name="critical"
                label="Flag as critical - the requesting clinician must be notified"
                helperText="Values beyond critical limits are flagged automatically."
              />
            </div>
          </div>
          <FormAlert>{status?.error}</FormAlert>
          <div className="form-actions">
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" icon={ClipboardCheck} loading={isSubmitting}>
              Save result
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  );
};

/**
 * Enter results for an open order. Loads the order's test definition (parameters + ranges).
 * @param {{ order: object, open: boolean, onClose: () => void, onSubmit: (order, parameters, values) => Promise<any> }} props
 */
const LabResultModal = ({ order: summary, open, onClose, onSubmit }) => {
  const { order, loading, error, retry } = useLabOrder(summary.id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Enter result · ${summary.testName}`}
      description={`${summary.id} · ordered ${formatDateTime(summary.orderedAt)}`}
      closeOnOverlayClick={false}
    >
      <dl className={styles.context}>
        <div>
          <dt>Patient</dt>
          <dd>{summary.patientName}</dd>
        </div>
        <div>
          <dt>Requested by</dt>
          <dd>{summary.doctorName}</dd>
        </div>
        <div>
          <dt>Sample</dt>
          <dd>{summary.sampleType}</dd>
        </div>
      </dl>
      {loading && (
        <div className={styles.loading} aria-busy="true" aria-label="Loading test parameters">
          <Skeleton height={38} count={3} />
        </div>
      )}
      {!loading && error && (
        <ErrorState
          compact
          title={LAB_MESSAGES.ORDER_FAILED}
          message={error.message}
          onRetry={retry}
        />
      )}
      {!loading && !error && order && (
        <ResultForm order={order} onClose={onClose} onSubmit={onSubmit} />
      )}
    </Modal>
  );
};

export default LabResultModal;
