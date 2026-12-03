import { useCallback, useState } from 'react';
import { Form, Formik } from 'formik';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import Button from '@/components/common/Button';
import { FormAlert, FormInput, FormOtpInput } from '@/components/form';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { API_ERRORS } from '@/services/api/apiErrors';
import { applyApiErrorsToForm } from '@/utils/error';
import { mfaCodeSchema, recoveryCodeSchema } from '../authValidation';
import AuthHeader from '../components/AuthHeader';
import { MFA_MOCK_CODE } from '../mfaConstants';
import styles from '../components/Auth.module.css';

const RECOVERABLE_CONFLICTS = [
  API_ERRORS.MFA_NOT_PENDING,
  API_ERRORS.MFA_ALREADY_ENROLLED,
  API_ERRORS.MFA_ENROLLMENT_NOT_STARTED,
];

/**
 * Returning user (state `mfa_pending`): current authenticator code, or a single-use
 * recovery code if the phone is lost. Success rotates the session cookie and CSRF token;
 * the route guards then continue to the practice picker or the app.
 */
const MfaVerifyPage = () => {
  useDocumentTitle('Verify sign-in');
  const { user, verifyMfa, logout, reloadSession } = useAuth();
  const [useRecovery, setUseRecovery] = useState(false);

  const handleSubmit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await verifyMfa(
          useRecovery ? { recoveryCode: values.recoveryCode.trim() } : { code: values.code },
        );
      } catch (error) {
        if (error.code === API_ERRORS.INVALID_MFA_CODE) {
          const field = useRecovery ? 'recoveryCode' : 'code';
          helpers.setFieldValue(field, '', false);
          helpers.setFieldError(
            field,
            useRecovery
              ? 'That recovery code is not valid or has already been used.'
              : 'Incorrect code. Check your authenticator app and try again.',
          );
          return;
        }
        if (RECOVERABLE_CONFLICTS.includes(error.code)) {
          // Called in the wrong state (e.g. another tab finished first): re-read the session.
          await reloadSession().catch(() => {});
          return;
        }
        // unauthenticated (5 wrong codes) is handled centrally: the guards return to sign-in.
        applyApiErrorsToForm(error, helpers);
      }
    },
    [useRecovery, verifyMfa, reloadSession],
  );

  return (
    <>
      <span className={styles.mfaIcon} aria-hidden="true">
        {useRecovery ? <KeyRound size={26} /> : <ShieldCheck size={26} />}
      </span>
      <AuthHeader
        title={useRecovery ? 'Use a recovery code' : 'Two-step verification'}
        subtitle={
          useRecovery
            ? 'Enter one of the recovery codes you saved when you set up two-step verification. Each code works once.'
            : `Open your authenticator app and enter the 6-digit code for ${user?.email ?? 'your account'}.`
        }
      />

      <Formik
        key={useRecovery ? 'recovery' : 'code'}
        initialValues={useRecovery ? { recoveryCode: '' } : { code: '' }}
        validationSchema={useRecovery ? recoveryCodeSchema : mfaCodeSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, status, submitForm }) => (
          <Form className={styles.form} noValidate>
            {MFA_MOCK_CODE && !useRecovery && (
              <p className={styles.demo}>
                Offline mock code: <code>{MFA_MOCK_CODE}</code>
              </p>
            )}

            {useRecovery ? (
              <FormInput
                name="recoveryCode"
                label="Recovery code"
                placeholder="ABCD-EFGH-JKMN-PQRS"
                autoComplete="one-time-code"
                icon={KeyRound}
                className="mono"
                autoFocus
                required
              />
            ) : (
              <FormOtpInput
                name="code"
                label="Authentication code"
                length={6}
                autoFocus
                onComplete={() => setTimeout(submitForm, 0)}
              />
            )}

            <FormAlert>{status?.error}</FormAlert>

            <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={ShieldCheck}>
              Verify
            </Button>

            <div className={styles.mfaLinks}>
              <button
                type="button"
                className={styles.link}
                onClick={() => setUseRecovery((value) => !value)}
              >
                {useRecovery
                  ? 'Use my authenticator app instead'
                  : 'Lost your phone? Use a recovery code'}
              </button>
            </div>

            <button type="button" className={styles.backLink} onClick={logout}>
              <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
            </button>
          </Form>
        )}
      </Formik>
    </>
  );
};

export default MfaVerifyPage;
