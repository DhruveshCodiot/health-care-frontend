import { Form, Formik } from 'formik';
import { KeyRound } from 'lucide-react';
import Button from '@/components/common/Button';
import { FormAlert } from '@/components/form';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyApiErrorsToForm } from '@/utils/error';
import { ACCOUNT_PASSWORD_MIN_LENGTH } from '@/validations/commonValidation';
import { newPasswordInitialValues, newPasswordSchema } from '../authValidation';
import AuthHeader from '../components/AuthHeader';
import PasswordField from '../components/PasswordField';
import styles from '../components/Auth.module.css';

/**
 * Session state `password_change_required`: the user signed in with a temporary password
 * from an administrator and must choose their own. The API then moves the session on to
 * MFA (enrollment the first time, otherwise verify) and the guards route on that state.
 */
const SetPasswordPage = () => {
  useDocumentTitle('Set your password');
  const { user, setInitialPassword, logout } = useAuth();

  const handleSubmit = async ({ newPassword }, helpers) => {
    helpers.setStatus(undefined);
    try {
      await setInitialPassword({ newPassword });
    } catch (error) {
      applyApiErrorsToForm(error, helpers);
    }
  };

  return (
    <>
      <AuthHeader
        title="Choose your password"
        subtitle={`You signed in${user?.email ? ` as ${user.email}` : ''} with a temporary password. Set your own to continue.`}
      />
      <Formik
        initialValues={newPasswordInitialValues}
        validationSchema={newPasswordSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, status }) => (
          <Form className={styles.form} noValidate>
            <PasswordField
              name="newPassword"
              label="New Password"
              autoComplete="new-password"
              helperText={`At least ${ACCOUNT_PASSWORD_MIN_LENGTH} characters, different from the temporary one. Don't include your name or email.`}
              showStrength
              required
              autoFocus
            />
            <PasswordField
              name="confirmPassword"
              label="Confirm Password"
              autoComplete="new-password"
              required
            />
            <FormAlert>{status?.error}</FormAlert>
            <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={KeyRound}>
              Set Password
            </Button>
            <button type="button" className={styles.backLink} onClick={logout}>
              Cancel and sign out
            </button>
          </Form>
        )}
      </Formik>
    </>
  );
};

export default SetPasswordPage;
