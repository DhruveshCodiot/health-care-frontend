import { useMemo } from 'react';
import { Form, Formik } from 'formik';
import * as Yup from 'yup';
import { Plus, Save, Stethoscope } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormInput } from '@/components/form';
import { clinicLimitRule, clinicSchema } from '@/validations/tenantValidation';
import { MAX_CLINIC_LIMIT } from '../tenantConstants';
import { clinicInitialValues } from '../tenantHelpers';
import ClinicFields from './ClinicFields';
import styles from './TenantDetails.module.css';

const DialogFooter = ({ status, onCancel, submitting, submitLabel, icon }) => (
  <div className={styles.dialogFooter}>
    <FormAlert>{status?.error}</FormAlert>
    <div className="form-actions">
      <Button variant="outline" onClick={onCancel} disabled={submitting}>
        Cancel
      </Button>
      <Button type="submit" icon={icon} loading={submitting}>
        {submitLabel}
      </Button>
    </div>
  </div>
);

/** Add a clinic site to the tenant (only offered while under the clinic limit). */
export const AddClinicDialog = ({ open, tenant, clinics = [], onClose, onSubmit }) => {
  const remaining = tenant.clinicLimit - tenant.clinicCount;
  const initialValues = useMemo(
    () => clinicInitialValues(clinics.find((clinic) => clinic.primary) ?? clinics[0]),
    [clinics],
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add clinic"
      description={`${tenant.organizationName} can add ${remaining} more ${
        remaining === 1 ? 'clinic' : 'clinics'
      } (${tenant.clinicCount} of ${tenant.clinicLimit} used).`}
      size="lg"
      closeOnOverlayClick={false}
    >
      <Formik initialValues={initialValues} validationSchema={clinicSchema} onSubmit={onSubmit}>
        {({ isSubmitting, status }) => (
          <Form noValidate aria-label="Add clinic">
            <ClinicFields />
            <DialogFooter
              status={status}
              onCancel={onClose}
              submitting={isSubmitting}
              submitLabel="Add clinic"
              icon={Plus}
            />
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

/** Change how many clinics the tenant may run (never below its current number). */
export const ClinicLimitDialog = ({ open, tenant, onClose, onSubmit }) => {
  const schema = useMemo(
    () => Yup.object({ clinicLimit: clinicLimitRule(Math.max(1, tenant.clinicCount)) }),
    [tenant.clinicCount],
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Clinic limit"
      description={`How many clinics ${tenant.organizationName} can run. It currently has ${tenant.clinicCount}.`}
      size="sm"
    >
      <Formik
        initialValues={{ clinicLimit: tenant.clinicLimit }}
        validationSchema={schema}
        onSubmit={onSubmit}
      >
        {({ isSubmitting, status }) => (
          <Form noValidate aria-label="Clinic limit">
            <FormInput
              name="clinicLimit"
              type="number"
              label="Clinics allowed"
              required
              min={Math.max(1, tenant.clinicCount)}
              max={MAX_CLINIC_LIMIT}
              step={1}
              icon={Stethoscope}
              helperText={`Between ${Math.max(1, tenant.clinicCount)} and ${MAX_CLINIC_LIMIT}. Lower it only after removing clinics.`}
              autoFocus
            />
            <DialogFooter
              status={status}
              onCancel={onClose}
              submitting={isSubmitting}
              submitLabel="Save limit"
              icon={Save}
            />
          </Form>
        )}
      </Formik>
    </Modal>
  );
};
