import { useMemo } from 'react';
import { Form, Formik } from 'formik';
import { AlertTriangle, LogOut } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormDatePicker, FormSelect, FormTextarea } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { formatDateTime, toInputDate } from '@/utils/formatDate';
import { createDischargeSchema } from '@/validations/admissionValidation';
import { DISCHARGE_CONDITION, DISCHARGE_CONDITION_OPTIONS } from '../admissionConstants';
import { toInputDateTime } from '../admissionUtils';
import AdmissionContext from './AdmissionContext';
import styles from './Admissions.module.css';

/**
 * Discharge an active admission. Discharging releases the bed to housekeeping, so the modal
 * leads with a confirmation-style notice.
 *
 * @param {{ admission: object, open: boolean, onClose: () => void, onSubmit: (admission, values) => Promise<any> }} props
 */
const DischargeModal = ({ admission, open, onClose, onSubmit }) => {
  const schema = useMemo(() => createDischargeSchema(admission.admittedAt), [admission.admittedAt]);
  const initialValues = useMemo(
    () => ({
      dischargedAt: toInputDateTime(),
      condition: DISCHARGE_CONDITION.IMPROVED,
      summary: '',
      followUpDate: '',
    }),
    [],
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
      role="alertdialog"
      title={`Discharge ${admission.patientName}?`}
      description={`Admission ${admission.id}`}
      closeOnOverlayClick={false}
    >
      <div className={styles.notice}>
        <AlertTriangle size={18} className={styles.noticeIcon} aria-hidden="true" />
        <span>
          Bed <strong>{admission.bedNumber}</strong> will be released and sent for cleaning. A
          discharged admission cannot be reopened.
        </span>
      </div>
      <AdmissionContext admission={admission} />
      <Formik initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit}>
        {({ isSubmitting, status, values }) => (
          <Form noValidate>
            <div className="form-grid">
              <FormDatePicker
                name="dischargedAt"
                label="Discharge date & time"
                mode="datetime-local"
                required
                min={toInputDateTime(admission.admittedAt)}
                helperText={`Admitted ${formatDateTime(admission.admittedAt)}`}
              />
              <FormSelect
                name="condition"
                label="Condition at discharge"
                required
                options={DISCHARGE_CONDITION_OPTIONS}
              />
              <div className="span-2">
                <FormTextarea
                  name="summary"
                  label="Discharge summary"
                  required
                  rows={4}
                  maxLength={2000}
                  placeholder="Course in hospital, treatment given, medications on discharge and advice"
                />
              </div>
              <FormDatePicker
                name="followUpDate"
                label="Follow-up date"
                min={
                  values.dischargedAt ? values.dischargedAt.slice(0, 10) : toInputDate(new Date())
                }
                helperText="Optional. Leave blank if no follow-up is needed."
              />
            </div>
            <FormAlert>{status?.error}</FormAlert>
            <div className="form-actions">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting} data-autofocus>
                Cancel
              </Button>
              <Button type="submit" variant="danger" icon={LogOut} loading={isSubmitting}>
                Discharge patient
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default DischargeModal;
