import { useState } from 'react';
import { Form, Formik } from 'formik';
import { AlertTriangle, CheckCircle2, Send } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormInput } from '@/components/form';
import { normalizeError } from '@/utils/error';
import { testEmailSchema } from '@/validations/emailSettingsValidation';
import { PROVIDER_LABEL } from '../emailSettingsConstants';
import styles from './EmailSettings.module.css';

const FORM_ID = 'test-email-form';

/**
 * Sends a test e-mail with the settings in the form (`settings` = the unsaved payload) or the
 * saved ones (`settings` = null), and shows what happened: delivered, or the server's reason.
 */
const TestEmailDialog = ({ open, onClose, defaultTo = '', settings, sendTest, senderLabel }) => {
  const [result, setResult] = useState(null);

  const close = () => {
    setResult(null);
    onClose();
  };

  const submit = async ({ to }) => {
    setResult(null);
    try {
      const response = await sendTest({ to: to.trim(), settings });
      setResult({ ok: true, ...response.data });
    } catch (error) {
      setResult({ ok: false, message: normalizeError(error).message });
    }
  };

  return (
    <Formik
      initialValues={{ to: defaultTo }}
      validationSchema={testEmailSchema}
      onSubmit={submit}
      enableReinitialize
    >
      {({ isSubmitting }) => (
        <Modal
          open={open}
          onClose={close}
          title="Send a test e-mail"
          description={
            settings
              ? 'Uses the settings in the form, including changes you have not saved yet.'
              : 'Uses the saved settings.'
          }
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={close}>
                Close
              </Button>
              <Button type="submit" form={FORM_ID} icon={Send} loading={isSubmitting}>
                {result ? 'Send again' : 'Send test'}
              </Button>
            </>
          }
        >
          <Form id={FORM_ID} noValidate className="stack">
            <FormInput name="to" type="email" label="Send to" autoComplete="email" required />
            {senderLabel && <p className={styles.testFrom}>From {senderLabel}</p>}
            {result?.ok && (
              <div className={styles.testResult} data-ok="true" role="status">
                <CheckCircle2 size={18} aria-hidden="true" />
                <div>
                  <strong>Delivered to {result.to}</strong>
                  <span>
                    via {PROVIDER_LABEL[result.provider] ?? result.provider} in {result.durationMs}{' '}
                    ms · from {result.from}
                  </span>
                  <span className="mono">{result.messageId}</span>
                </div>
              </div>
            )}
            {result && !result.ok && (
              <div className={styles.testResult} role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <div>
                  <strong>Not delivered</strong>
                  <span>{result.message}</span>
                </div>
              </div>
            )}
          </Form>
        </Modal>
      )}
    </Formik>
  );
};

export default TestEmailDialog;
