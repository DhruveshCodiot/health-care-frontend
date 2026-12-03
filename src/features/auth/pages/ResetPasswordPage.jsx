import { useEffect, useState } from 'react';
import { Form, Formik } from 'formik';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import Button from '@/components/common/Button';
import { FormAlert } from '@/components/form';
import { MESSAGES } from '@/constants/messages';
import { ROUTES } from '@/constants/routes';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import { ACCOUNT_PASSWORD_MIN_LENGTH } from '@/validations/commonValidation';
import { usePasswordRecovery } from '../authHooks';
import {
  RESET_TOKEN_PATTERN,
  newPasswordInitialValues,
  newPasswordSchema,
} from '../authValidation';
import AuthHeader from '../components/AuthHeader';
import AuthResult from '../components/AuthResult';
import PasswordField from '../components/PasswordField';
import styles from '../components/Auth.module.css';

/** The emailed link carries the token in the fragment (`#token=...`); `?token=` also works. */
const readToken = ({ hash, search }) =>
  new URLSearchParams(hash.replace(/^#/, '')).get('token') ??
  new URLSearchParams(search).get('token');

const ResetPasswordPage = () => {
  useDocumentTitle('Reset password');
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { resetPassword } = usePasswordRecovery();
  // Read once, then drop the token from the address bar (and so from history and screenshots).
  const [token] = useState(() => readToken(location));
  const validToken = Boolean(token && RESET_TOKEN_PATTERN.test(token));

  useEffect(() => {
    if (location.hash || location.search) navigate(location.pathname, { replace: true });
  }, [location.hash, location.search, location.pathname, navigate]);

  const handleSubmit = async ({ newPassword }, helpers) => {
    helpers.setStatus(undefined);
    try {
      await resetPassword({ token, newPassword });
      toast.success(MESSAGES.RESET_PASSWORD_SUCCESS);
      navigate(ROUTES.LOGIN, { replace: true });
    } catch (error) {
      applyApiErrorsToForm(error, helpers);
    }
  };

  if (!validToken) {
    return (
      <AuthResult
        variant="error"
        title="Invalid reset link"
        message="This password reset link is missing or malformed. Request a new one to continue."
      >
        <Button to={ROUTES.FORGOT_PASSWORD} fullWidth size="lg">
          Request a new link
        </Button>
      </AuthResult>
    );
  }

  return (
    <>
      <AuthHeader
        title="Set a new password"
        subtitle="Resetting your password signs you out on every device. Your authenticator app stays set up."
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
              helperText={`At least ${ACCOUNT_PASSWORD_MIN_LENGTH} characters. Don't include your name or email.`}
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
              Reset Password
            </Button>
            <Link to={ROUTES.LOGIN} className={styles.backLink}>
              <ArrowLeft size={16} aria-hidden="true" /> Back to Sign In
            </Link>
          </Form>
        )}
      </Formik>
    </>
  );
};

export default ResetPasswordPage;
