import { useCallback, useEffect, useState } from 'react';
import { Form, Formik } from 'formik';
import QRCode from 'qrcode';
import { ArrowLeft, Check, Copy, ShieldPlus } from 'lucide-react';
import Button from '@/components/common/Button';
import ErrorState from '@/components/common/ErrorState';
import Skeleton from '@/components/common/Skeleton';
import { FormAlert, FormOtpInput } from '@/components/form';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useToast } from '@/hooks/useToast';
import { API_ERRORS } from '@/services/api/apiErrors';
import { applyApiErrorsToForm } from '@/utils/error';
import { useMfaEnrollment } from '../authHooks';
import { mfaCodeSchema } from '../authValidation';
import AuthHeader from '../components/AuthHeader';
import { AUTHENTICATOR_APPS, MFA_MOCK_CODE, formatSecret } from '../mfaConstants';
import styles from '../components/Auth.module.css';

/** Renders the otpauth URI as a QR image locally - the secret never leaves the browser. */
const useQrCode = (otpauthUri) => {
  const [dataUrl, setDataUrl] = useState(null);
  useEffect(() => {
    if (!otpauthUri) return undefined;
    let cancelled = false;
    QRCode.toDataURL(otpauthUri, { errorCorrectionLevel: 'M', margin: 1, width: 208 })
      .then((url) => !cancelled && setDataUrl(url))
      .catch(() => !cancelled && setDataUrl(null));
    return () => {
      cancelled = true;
    };
  }, [otpauthUri]);
  return dataUrl;
};

/**
 * First sign-in (state `mfa_enrollment`): add the account to an authenticator app, then confirm
 * with the first 6-digit code. Success returns 10 recovery codes (next screen).
 */
const MfaSetupPage = () => {
  useDocumentTitle('Set up two-step verification');
  const { confirmEnrollment, logout, reloadSession } = useAuth();
  const toast = useToast();
  const { enrollment, loading, error, retry } = useMfaEnrollment();
  const qrCode = useQrCode(enrollment?.otpauthUri);
  const [copied, setCopied] = useState(false);

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy', 'Select the key and copy it manually.');
    }
  };

  const handleSubmit = useCallback(
    async ({ code }, helpers) => {
      helpers.setStatus(undefined);
      try {
        await confirmEnrollment(code);
      } catch (submitError) {
        if (submitError.code === API_ERRORS.INVALID_MFA_CODE) {
          helpers.setFieldValue('code', '', false);
          helpers.setFieldError(
            'code',
            'Incorrect code. Make sure your phone’s time is correct and try the newest code.',
          );
          return;
        }
        if (
          [API_ERRORS.MFA_ALREADY_ENROLLED, API_ERRORS.MFA_NOT_PENDING].includes(submitError.code)
        ) {
          await reloadSession().catch(() => {});
          return;
        }
        if (submitError.code === API_ERRORS.MFA_ENROLLMENT_NOT_STARTED) {
          retry();
        }
        applyApiErrorsToForm(submitError, helpers);
      }
    },
    [confirmEnrollment, reloadSession, retry],
  );

  return (
    <>
      <span className={styles.mfaIcon} aria-hidden="true">
        <ShieldPlus size={26} />
      </span>
      <AuthHeader
        title="Set up two-step verification"
        subtitle="Your account needs an authenticator app. You only do this once."
      />

      {loading && (
        <div className={styles.setupLoading} aria-busy="true">
          <Skeleton width={208} height={208} radius="var(--radius-md)" />
          <Skeleton count={3} />
        </div>
      )}

      {!loading && error && (
        <ErrorState title="Could not start setup" message={error.message} onRetry={retry} />
      )}

      {!loading && enrollment && (
        <ol className={styles.setupSteps}>
          <li>
            <strong>Install an authenticator app</strong>
            <span>For example {AUTHENTICATOR_APPS.join(', ')}.</span>
          </li>
          <li>
            <strong>Scan this QR code</strong>
            <div className={styles.qrRow}>
              <div className={styles.qrFrame}>
                {qrCode ? (
                  <img
                    src={qrCode}
                    alt="QR code to add this account to your authenticator app"
                    width={208}
                    height={208}
                  />
                ) : (
                  <Skeleton width={208} height={208} />
                )}
              </div>
              <div className={styles.secretBlock}>
                <span>Can&apos;t scan? Enter this key manually:</span>
                <code className={styles.secret} aria-label="Setup key">
                  {formatSecret(enrollment.secret)}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  icon={copied ? Check : Copy}
                  onClick={copySecret}
                >
                  {copied ? 'Copied' : 'Copy key'}
                </Button>
              </div>
            </div>
          </li>
          <li>
            <strong>Enter the 6-digit code from the app</strong>
            <Formik
              initialValues={{ code: '' }}
              validationSchema={mfaCodeSchema}
              onSubmit={handleSubmit}
            >
              {({ isSubmitting, status, submitForm }) => (
                <Form className={styles.form} noValidate>
                  {MFA_MOCK_CODE && (
                    <p className={styles.demo}>
                      Offline mock code: <code>{MFA_MOCK_CODE}</code>
                    </p>
                  )}
                  <FormOtpInput
                    name="code"
                    label="Authentication code"
                    length={6}
                    onComplete={() => setTimeout(submitForm, 0)}
                  />
                  <FormAlert>{status?.error}</FormAlert>
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    loading={isSubmitting}
                    icon={ShieldPlus}
                  >
                    Turn on two-step verification
                  </Button>
                </Form>
              )}
            </Formik>
          </li>
        </ol>
      )}

      <button type="button" className={styles.backLink} onClick={logout}>
        <ArrowLeft size={16} aria-hidden="true" /> Cancel and sign out
      </button>
    </>
  );
};

export default MfaSetupPage;
