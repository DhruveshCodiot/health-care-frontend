import { useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { API_ERRORS } from '@/services/api/apiErrors';
import { applyApiErrorsToForm } from '@/utils/error';
import { SIGNED_OUT_MESSAGES } from '../authFlow';
import AuthHeader from '../components/AuthHeader';
import LoginForm from '../components/LoginForm';

/**
 * Password step. On success the session `state` (mfa_enrollment / mfa_pending) decides the
 * next screen - the route guards handle the redirect, so this page never guesses.
 */
const LoginPage = () => {
  useDocumentTitle('Sign in');
  const { login, signedOutReason, clearSignedOutReason } = useAuth();

  const handleSubmit = useCallback(
    async ({ email, password }, helpers) => {
      helpers.setStatus(undefined);
      clearSignedOutReason();
      try {
        await login({ email: email.trim(), password });
      } catch (error) {
        if (error.code === API_ERRORS.INVALID_CREDENTIALS) {
          // Same message for every failure - never hint which part was wrong.
          helpers.setStatus({ error: 'Invalid email or password' });
          helpers.setFieldValue('password', '', false);
          return;
        }
        applyApiErrorsToForm(error, helpers);
      }
    },
    [login, clearSignedOutReason],
  );

  return (
    <>
      <AuthHeader title="Welcome Back" subtitle="Sign in to your practice dashboard" />
      <LoginForm onSubmit={handleSubmit} notice={SIGNED_OUT_MESSAGES[signedOutReason]} />
    </>
  );
};

export default LoginPage;
