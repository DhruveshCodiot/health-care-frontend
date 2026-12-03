import { Form, Formik } from 'formik';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/common';
import { FormAlert, FormPasswordInput } from '@/components/form';
import { changePasswordSchema } from '@/validations/authValidation';
import PasswordStrengthMeter from './PasswordStrengthMeter';

const INITIAL_VALUES = { currentPassword: '', newPassword: '', confirmPassword: '' };

const ChangePasswordForm = ({ onSubmit }) => (
  <Formik
    initialValues={INITIAL_VALUES}
    validationSchema={changePasswordSchema}
    onSubmit={onSubmit}
  >
    {({ isSubmitting, status, values, dirty }) => (
      <Form noValidate className="stack">
        <FormPasswordInput
          name="currentPassword"
          label="Current password"
          autoComplete="current-password"
          required
        />
        <FormPasswordInput
          name="newPassword"
          label="New password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          required
        />
        <PasswordStrengthMeter password={values.newPassword} />
        <FormPasswordInput
          name="confirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
          required
        />

        <FormAlert>{status?.error}</FormAlert>

        <div className="form-actions">
          <Button type="submit" icon={KeyRound} loading={isSubmitting} disabled={!dirty}>
            Update Password
          </Button>
        </div>
      </Form>
    )}
  </Formik>
);

export default ChangePasswordForm;
