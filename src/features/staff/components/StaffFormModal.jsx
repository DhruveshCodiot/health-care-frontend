import { Form, Formik } from 'formik';
import { Save } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import {
  FormAlert,
  FormDatePicker,
  FormInput,
  FormPhoneInput,
  FormSelect,
} from '@/components/form';
import { toInputDate } from '@/utils/formatDate';
import { staffSchema } from '@/validations/staffValidation';
import {
  EMPLOYMENT_TYPE_OPTIONS,
  SHIFT_OPTIONS,
  STAFF_ROLE_OPTIONS,
  STAFF_STATUS_OPTIONS,
} from '../staffConstants';
import styles from './StaffFormModal.module.css';

/**
 * Add / edit staff member in a modal. State and submit handling come from `useStaffDirectory().form`.
 */
const StaffFormModal = ({ form, departmentOptions, departmentsLoading }) => {
  const title = form.editing ? 'Edit staff member' : 'Add staff member';

  return (
    <Modal
      open={form.isOpen}
      onClose={form.close}
      title={title}
      description={
        form.editing
          ? `Update ${form.editing.name}'s role, department and shift.`
          : 'Register a nurse, technician or support staff member.'
      }
      size="lg"
      closeOnOverlayClick={false}
    >
      <Formik
        key={form.editing?.id ?? 'new'}
        initialValues={form.initialValues}
        validationSchema={staffSchema}
        onSubmit={form.submit}
      >
        {({ isSubmitting, status }) => (
          <Form noValidate aria-label={title}>
            <div className="form-grid">
              <FormInput name="firstName" label="First name" required autoComplete="given-name" />
              <FormInput name="lastName" label="Last name" required autoComplete="family-name" />
              <FormInput name="email" type="email" label="Email" required autoComplete="email" />
              <FormPhoneInput name="phone" label="Phone" required />
              <FormSelect
                name="role"
                label="Role"
                required
                options={STAFF_ROLE_OPTIONS}
                placeholder="Select role"
              />
              <FormInput name="designation" label="Designation" placeholder="e.g. Charge Nurse" />
              <FormSelect
                name="departmentId"
                label="Department"
                required
                options={departmentOptions}
                loading={departmentsLoading}
                placeholder="Select department"
              />
              <FormSelect
                name="shift"
                label="Shift"
                required
                options={SHIFT_OPTIONS}
                placeholder="Select shift"
              />
              <FormSelect
                name="employmentType"
                label="Employment type"
                required
                options={EMPLOYMENT_TYPE_OPTIONS}
                placeholder="Select type"
              />
              <FormSelect
                name="status"
                label="Status"
                required
                options={STAFF_STATUS_OPTIONS}
                placeholder="Select status"
              />
              <FormDatePicker
                name="joinedAt"
                label="Joining date"
                required
                max={toInputDate(new Date())}
              />
            </div>

            <div className={styles.footer}>
              <FormAlert>{status?.error}</FormAlert>
              <div className="form-actions">
                <Button variant="outline" onClick={form.close} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" icon={Save} loading={isSubmitting}>
                  {form.editing ? 'Save changes' : 'Add staff member'}
                </Button>
              </div>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default StaffFormModal;
