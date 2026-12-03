import { useState } from 'react';
import { Form, Formik, setIn, useFormikContext } from 'formik';
import { CheckCircle2, Info, Mail, Save, Send, Undo2 } from 'lucide-react';
import clsx from 'clsx';
import { Button, Card, ErrorState, SkeletonCard } from '@/components/common';
import { FormAlert, FormInput, FormSelect } from '@/components/form';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { normalizeError } from '@/utils/error';
import { formatDateTime } from '@/utils/formatDate';
import { emailSettingsSchema } from '@/validations/emailSettingsValidation';
import {
  EMAIL_PROVIDERS,
  EMAIL_SCOPES,
  EMAIL_USES,
  PROVIDER_LABEL,
  SES_REGIONS,
  SMTP_DEFAULT_PORT,
  SMTP_PORT_OPTIONS,
  SMTP_SSL_PORT,
} from '../emailSettingsConstants';
import { toEmailFormValues, toEmailPayload } from '../emailSettingsService';
import ProviderPicker from './ProviderPicker';
import SecretField from './SecretField';
import TestEmailDialog from './TestEmailDialog';
import styles from './EmailSettings.module.css';

const sender = ({ fromName, fromAddress } = {}) =>
  fromAddress ? `${fromName || 'No name'} <${fromAddress}>` : 'not set';

const savedBy = (settings) =>
  settings?.updatedAt
    ? ` Last saved ${formatDateTime(settings.updatedAt)}${
        settings.updatedBy?.fullName ? ` by ${settings.updatedBy.fullName}` : ''
      }.`
    : '';

/** Where the saved settings stand (not the draft in the form). */
const StatusBanner = ({ scope, settings, tenantName }) => {
  const provider = PROVIDER_LABEL[settings.provider] ?? 'SMTP';
  let tone = 'info';
  let text;
  if (scope === EMAIL_SCOPES.PLATFORM) {
    if (settings.source === 'env') {
      text = (
        <>
          Using the server&apos;s <strong>.env</strong> values ({provider}). Save this form to
          manage e-mail here — fields you leave as they are keep working.
        </>
      );
    } else {
      tone = 'success';
      const count = settings.customTenantCount ?? 0;
      text = (
        <>
          Managed here, sending with <strong>{provider}</strong>.{savedBy(settings)}{' '}
          {count === 0
            ? 'Every tenant uses these settings.'
            : `${count === 1 ? '1 tenant sends' : `${count} tenants send`} with their own settings; the rest use these.`}
        </>
      );
    }
  } else if (settings.source === 'custom') {
    tone = 'success';
    text = (
      <>
        {tenantName} sends with its own <strong>{provider}</strong> settings, from{' '}
        <strong>{settings.fromAddress}</strong>.{savedBy(settings)}
      </>
    );
  } else {
    const platform = settings.platformDefault ?? {};
    text = (
      <>
        {tenantName} uses the platform&apos;s e-mail settings: <strong>{sender(platform)}</strong>{' '}
        via {PROVIDER_LABEL[platform.provider] ?? 'SMTP'}. Choose SMTP or Amazon SES to send from
        its own address.
      </>
    );
  }
  const Icon = tone === 'success' ? CheckCircle2 : Info;
  return (
    <p className={clsx(styles.banner, styles[`banner-${tone}`])} role="status">
      <Icon size={18} aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
};

/** SSL/TLS switch that also moves the port between 587 and 465 when it is a default one. */
const SslSwitch = ({ disabled }) => {
  const { values, setFieldValue } = useFormikContext();
  const toggle = (event) => {
    const secure = event.target.checked;
    setFieldValue('smtp.secure', secure);
    const port = Number(values.smtp.port);
    if (secure && port === SMTP_DEFAULT_PORT) setFieldValue('smtp.port', String(SMTP_SSL_PORT));
    if (!secure && port === SMTP_SSL_PORT) setFieldValue('smtp.port', String(SMTP_DEFAULT_PORT));
  };
  return (
    <label className={styles.switchRow}>
      <input
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={values.smtp.secure}
        onChange={toggle}
        disabled={disabled}
      />
      SSL/TLS from the start (port 465)
    </label>
  );
};

const SmtpFields = ({ settings, readOnly }) => (
  <section className={styles.section} aria-labelledby="email-smtp-heading">
    <h3 id="email-smtp-heading" className={styles.sectionTitle}>
      SMTP settings
    </h3>
    <div className={styles.gridWide}>
      <FormInput
        name="smtp.host"
        id="smtp-host"
        label="Host"
        placeholder="smtp.office365.com"
        required
      />
      <FormSelect
        name="smtp.port"
        id="smtp-port"
        label="Port"
        options={SMTP_PORT_OPTIONS}
        placeholder="Choose a port"
        helperText="587 (STARTTLS) or 465 (SSL)"
        required
      />
      <FormInput
        name="smtp.username"
        id="smtp-username"
        label="Username"
        autoComplete="off"
        helperText="Leave empty for a relay without login"
      />
      <SslSwitch disabled={readOnly} />
      <SecretField
        name="smtp.password"
        actionName="smtp.passwordAction"
        label="Password"
        stored={Boolean(settings?.smtp?.passwordSet)}
        hint={settings?.smtp?.passwordHint}
        helperText="Stored encrypted — never shown again"
        disabled={readOnly}
      />
    </div>
  </section>
);

const SesFields = ({ settings, readOnly }) => (
  <section className={styles.section} aria-labelledby="email-ses-heading">
    <h3 id="email-ses-heading" className={styles.sectionTitle}>
      Amazon SES settings
    </h3>
    <div className={styles.gridHalf}>
      <FormSelect
        name="ses.region"
        id="ses-region"
        label="AWS region"
        options={SES_REGIONS}
        placeholder="Choose a region"
        required
      />
      <span aria-hidden="true" />
      <FormInput
        name="ses.accessKeyId"
        id="ses-access-key-id"
        label="Access key ID"
        autoComplete="off"
        placeholder="AKIA…"
        helperText="Leave both keys empty to use the server's IAM role"
        className="mono"
      />
      <SecretField
        name="ses.secretAccessKey"
        actionName="ses.secretAction"
        label="Secret access key"
        stored={Boolean(settings?.ses?.secretAccessKeySet)}
        hint={settings?.ses?.secretAccessKeyHint}
        disabled={readOnly}
      />
    </div>
  </section>
);

/** A tenant on the platform default: what it sends with, and where that is changed. */
const PlatformDefaultSummary = ({ settings, canOpenPlatform }) => {
  const platform = settings?.platformDefault ?? {};
  return (
    <div className={styles.defaultBox}>
      <dl className={styles.defaultList}>
        <div>
          <dt>Sender</dt>
          <dd>{sender(platform)}</dd>
        </div>
        <div>
          <dt>Provider</dt>
          <dd>{PROVIDER_LABEL[platform.provider] ?? 'SMTP'}</dd>
        </div>
      </dl>
      {canOpenPlatform && (
        <Button variant="ghost" size="sm" to={ROUTES.SETTINGS_EMAIL}>
          Platform email configuration
        </Button>
      )}
    </div>
  );
};

/** API validation details (`smtp.host must …`) -> Formik errors on those fields. */
const detailErrors = (error) =>
  (error.details ?? []).reduce((errors, detail) => {
    const [path, ...rest] = String(detail)
      .replace(/^settings\./, '')
      .split(' ');
    return path.includes('.') || ['fromName', 'fromAddress', 'replyTo'].includes(path)
      ? setIn(errors, path, rest.join(' '))
      : errors;
  }, {});

/**
 * E-mail configuration for the platform or one tenant: provider (SMTP / Amazon SES, or the
 * platform default for a tenant), sender, provider settings, test e-mail and save.
 *
 * @param {{ scope: 'platform'|'tenant', tenantName?: string, email: ReturnType<
 *   typeof import('../emailSettingsHooks').useEmailSettings>, readOnly?: boolean,
 *   canOpenPlatform?: boolean }} props
 */
const EmailSettingsCard = ({
  scope,
  tenantName = 'This organization',
  email,
  readOnly = false,
  canOpenPlatform = false,
}) => {
  const { settings, loading, error, reload, save, sendTest } = email;
  const toast = useToast();
  const { user } = useAuth();
  const [test, setTest] = useState(null);

  if (error && !settings) {
    return (
      <Card>
        <ErrorState message={error.message} onRetry={reload} />
      </Card>
    );
  }
  if (loading && !settings) return <SkeletonCard lines={8} />;

  const isTenant = scope === EMAIL_SCOPES.TENANT;
  const initialValues = toEmailFormValues(settings, scope);
  const neverSaved = scope === EMAIL_SCOPES.PLATFORM && settings.source === 'env';

  const submit = async (values, helpers) => {
    helpers.setStatus(null);
    try {
      const response = await save(toEmailPayload(values, settings, scope));
      helpers.resetForm({ values: toEmailFormValues(response.data, scope) });
      toast.success(
        'E-mail settings saved',
        isTenant && values.provider === EMAIL_PROVIDERS.PLATFORM
          ? `${tenantName} uses the platform's settings`
          : `Sending with ${PROVIDER_LABEL[values.provider]}`,
      );
    } catch (saveError) {
      const appError = normalizeError(saveError);
      const fieldErrors = detailErrors(appError);
      if (Object.keys(fieldErrors).length) helpers.setErrors(fieldErrors);
      helpers.setStatus({ error: appError.message });
    }
  };

  const openTest = async ({ values, dirty, validateForm, setTouched }) => {
    if (dirty) {
      const errors = await validateForm();
      if (Object.keys(errors).length) {
        setTouched(setIn({}, Object.keys(errors)[0], true));
        toast.error('Check the settings first', 'Fix the highlighted fields, then send a test.');
        return;
      }
    }
    const usesPlatform = values.provider === EMAIL_PROVIDERS.PLATFORM;
    setTest({
      settings: dirty ? toEmailPayload(values, settings, scope) : null,
      sender: usesPlatform ? sender(settings.platformDefault) : sender(values),
    });
  };

  return (
    <Card framed className={styles.card}>
      <header className={styles.head}>
        <span className={styles.headIcon} aria-hidden="true">
          <Mail size={22} />
        </span>
        <div className={styles.headText}>
          <h2 className={styles.title}>Email configuration</h2>
          <p className={styles.subtitle}>
            {isTenant
              ? `How ${tenantName} sends e-mail — invitations to new users, password resets, reminders and notifications.`
              : 'How the platform sends e-mail — new tenant invitations, platform staff e-mail, password resets, and the default for every tenant.'}
          </p>
        </div>
      </header>

      <ul className={styles.uses} aria-label="Used for">
        {EMAIL_USES[scope].map((use) => (
          <li key={use}>{use}</li>
        ))}
      </ul>

      <StatusBanner scope={scope} settings={settings} tenantName={tenantName} />

      <Formik
        initialValues={initialValues}
        validationSchema={emailSettingsSchema}
        onSubmit={submit}
        enableReinitialize
      >
        {(form) => {
          const { values, dirty, isSubmitting, status, resetForm } = form;
          const custom = values.provider !== EMAIL_PROVIDERS.PLATFORM;
          return (
            <Form noValidate className={styles.form}>
              <fieldset className={styles.fieldset} disabled={readOnly}>
                <legend className="sr-only">E-mail settings</legend>
                <section className={styles.section} aria-labelledby="email-provider-heading">
                  <h3 id="email-provider-heading" className={styles.sectionTitle}>
                    Provider
                  </h3>
                  <ProviderPicker scope={scope} disabled={readOnly} />
                </section>

                {custom ? (
                  <>
                    <section className={styles.section} aria-labelledby="email-sender-heading">
                      <h3 id="email-sender-heading" className={styles.sectionTitle}>
                        Sender
                      </h3>
                      <div className={styles.gridThree}>
                        <FormInput name="fromName" label="From name" required />
                        <FormInput
                          name="fromAddress"
                          type="email"
                          label="From address"
                          placeholder="no-reply@example.com"
                          required
                        />
                        <FormInput
                          name="replyTo"
                          type="email"
                          label="Reply-to (optional)"
                          placeholder="support@example.com"
                        />
                      </div>
                    </section>
                    {values.provider === EMAIL_PROVIDERS.SES ? (
                      <SesFields settings={settings} readOnly={readOnly} />
                    ) : (
                      <SmtpFields settings={settings} readOnly={readOnly} />
                    )}
                  </>
                ) : (
                  <PlatformDefaultSummary settings={settings} canOpenPlatform={canOpenPlatform} />
                )}
              </fieldset>

              <FormAlert>{status?.error}</FormAlert>

              {!readOnly && (
                <footer className={styles.footer}>
                  <span className={styles.footerNote} aria-live="polite">
                    {dirty ? 'Unsaved changes' : ''}
                  </span>
                  <div className={styles.footerActions}>
                    {dirty && (
                      <Button
                        variant="ghost"
                        icon={Undo2}
                        onClick={() => resetForm()}
                        disabled={isSubmitting}
                      >
                        Discard
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      icon={Send}
                      onClick={() => openTest(form)}
                      disabled={isSubmitting}
                    >
                      Send test e-mail
                    </Button>
                    <Button
                      type="submit"
                      icon={Save}
                      loading={isSubmitting}
                      disabled={!dirty && !neverSaved}
                    >
                      Save
                    </Button>
                  </div>
                </footer>
              )}
            </Form>
          );
        }}
      </Formik>

      <TestEmailDialog
        open={Boolean(test)}
        onClose={() => setTest(null)}
        defaultTo={user?.email ?? ''}
        settings={test?.settings ?? null}
        senderLabel={test?.sender}
        sendTest={sendTest}
      />
    </Card>
  );
};

export default EmailSettingsCard;
