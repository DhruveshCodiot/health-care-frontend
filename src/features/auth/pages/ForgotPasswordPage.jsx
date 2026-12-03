import { useState } from 'react';
import { Form, Formik } from 'formik';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import Button from '@/components/common/Button';
import { FormAlert, FormInput } from '@/components/form';
import { MESSAGES } from '@/constants/messages';
import { ROUTES } from '@/constants/routes';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyApiErrorsToForm } from '@/utils/error';
import { usePasswordRecovery } from '../authHooks';
import { forgotPasswordSchema } from '../authValidation';
import AuthHeader from '../components/AuthHeader';
import AuthResult from '../components/AuthResult';
import styles from '../components/Auth.module.css';

const ForgotPasswordPage = () => {
  useDocumentTitle('Forgot password');
  const { requestReset } = usePasswordRecovery();
  const [sentTo, setSentTo] = useState(null);

  const handleSubmit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      await requestReset({ email: values.email.trim() });
      setSentTo(values.email.trim());
    } catch (error) {
      applyApiErrorsToForm(error, helpers);
    }
  };

  const backToLogin = (
    <Link to={ROUTES.LOGIN} className={styles.backLink}>
      <ArrowLeft size={16} aria-hidden="true" /> Back to Sign In
    </Link>
  );

  if (sentTo) {
    return (
      <AuthResult title="Check your email" message={MESSAGES.FORGOT_PASSWORD_SENT}>
        <p className={styles.resultMessage}>
          We sent instructions to <strong>{sentTo}</strong>. The link expires in 30 minutes.
        </p>
        <Button variant="outline" fullWidth onClick={() => setSentTo(null)}>
          Use a different email
        </Button>
        {backToLogin}
      </AuthResult>
    );
  }

  return (
    <>
      <AuthHeader
        title="Forgot your password?"
        subtitle="Enter the email linked to your account and we'll send you a reset link."
      />
      <Formik
        initialValues={{ email: '' }}
        validationSchema={forgotPasswordSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, status }) => (
          <Form className={styles.form} noValidate>
            <FormInput
              name="email"
              type="email"
              label="Email"
              placeholder="you@hospital.com"
              icon={Mail}
              autoComplete="email"
              required
              autoFocus
            />
            <FormAlert>{status?.error}</FormAlert>
            <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={Send}>
              Send Reset Link
            </Button>
            {backToLogin}
          </Form>
        )}
      </Formik>
    </>
  );
};

export default ForgotPasswordPage;
