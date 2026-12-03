import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Form, Formik } from 'formik';
import * as Yup from 'yup';
import { ShieldCheck } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormOtpInput, FormPasswordInput } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { selectCurrentUser } from '../authSlice';
import { authService } from '../authService';
import {
  isReauthenticationPending,
  settleReauthentication,
  subscribeReauthentication,
} from '../reauth';

const schema = Yup.object({
  password: Yup.string().required('Enter your password'),
  code: Yup.string()
    .matches(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app')
    .required('Enter the 6-digit code from your authenticator app'),
});

const INITIAL_VALUES = { password: '', code: '' };

/** Wrong password / code (or the API's generic refusal) -> one clear instruction. */
const WRONG_DETAILS =
  'Your password or authenticator code is incorrect. Use the password you sign in with and the current 6-digit code from your authenticator app.';

/**
 * "Confirm it's you": shown when a sensitive action needs a recent re-authentication.
 * On success the action that asked for it is retried automatically.
 */
const ReauthDialog = () => {
  const [open, setOpen] = useState(isReauthenticationPending);
  useEffect(() => subscribeReauthentication(setOpen), []);
  const user = useSelector(selectCurrentUser);

  const cancel = () => settleReauthentication(false);

  const submit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      await authService.reauthenticate(values);
      settleReauthentication(true);
    } catch (error) {
      const appError = applyApiErrorsToForm(error, helpers);
      // Codes change every 30 seconds: clear the boxes for a fresh one, without an error on them.
      helpers.setFieldValue('code', '', false);
      helpers.setFieldTouched('code', false, false);
      const wrongDetails = [401, 403].includes(appError.status) || appError.status === 400;
      helpers.setStatus({ error: wrongDetails ? WRONG_DETAILS : appError.message });
    }
  };

  return (
    <Modal
      open={open}
      onClose={cancel}
      title="Confirm it's you"
      description={`This change needs your own sign-in details${
        user?.email ? ` (${user.email})` : ''
      }: your password and the current code from your authenticator app. You won't be asked again for 15 minutes.`}
      size="sm"
      closeOnOverlayClick={false}
    >
      {open && (
        <Formik initialValues={INITIAL_VALUES} validationSchema={schema} onSubmit={submit}>
          {({ isSubmitting, status }) => (
            <Form noValidate aria-label="Confirm it's you">
              <div className="stack">
                <FormPasswordInput
                  name="password"
                  label="Your password"
                  autoComplete="current-password"
                  autoFocus
                  required
                />
                <FormOtpInput
                  name="code"
                  label="Authenticator code"
                  helperText="The 6-digit code you enter when you sign in. It changes every 30 seconds."
                />
                <FormAlert>{status?.error}</FormAlert>
              </div>
              <div className="form-actions">
                <Button variant="outline" onClick={cancel} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" icon={ShieldCheck} loading={isSubmitting}>
                  Confirm and continue
                </Button>
              </div>
            </Form>
          )}
        </Formik>
      )}
    </Modal>
  );
};

export default ReauthDialog;
