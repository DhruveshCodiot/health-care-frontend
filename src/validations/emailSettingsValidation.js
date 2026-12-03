import * as Yup from 'yup';
import {
  EMAIL_PROVIDERS,
  SECRET_ACTIONS,
  SMTP_PORT_OPTIONS,
} from '@/features/emailSettings/emailSettingsConstants';
import { emailRule, optionalEmailRule } from './commonValidation';

const HOST =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const AWS_ACCESS_KEY_ID = /^[A-Z0-9]{16,128}$/;

const isProvider = (provider) => (value) => value === provider;
/** A new secret is typed in this save (the input is shown and not empty). */
const typedSecret = (action, value) => action === SECRET_ACTIONS.REPLACE && Boolean(value);
/** A secret will be stored after this save (kept, or typed in). */
const willHaveSecret = (action, value) =>
  action === SECRET_ACTIONS.KEEP || typedSecret(action, value);

const smtpSchema = Yup.object({
  host: Yup.string()
    .trim()
    .max(253)
    .matches(HOST, 'Enter a host name, e.g. smtp.office365.com')
    .required('Host is required'),
  port: Yup.string()
    .oneOf(
      SMTP_PORT_OPTIONS.map((option) => option.value),
      'Use port 25, 465, 587 or 2525',
    )
    .required('Port is required'),
  secure: Yup.boolean(),
  username: Yup.string().trim().max(254),
  password: Yup.string()
    .max(512)
    .test('password-with-username', 'Enter the password for this username', function check(value) {
      const { username, passwordAction } = this.parent;
      if (!String(username ?? '').trim()) return true;
      return passwordAction === SECRET_ACTIONS.REPLACE ? Boolean(value) : true;
    }),
  passwordAction: Yup.string(),
});

const sesSchema = Yup.object({
  region: Yup.string().required('Choose the AWS region'),
  accessKeyId: Yup.string()
    .trim()
    .matches(AWS_ACCESS_KEY_ID, 'An access key ID is 16+ capital letters and digits (AKIA...)')
    .test(
      'key-pair',
      'Enter the access key ID that goes with the secret key',
      function check(value) {
        const { secretAction, secretAccessKey } = this.parent;
        return Boolean(String(value ?? '').trim()) || !typedSecret(secretAction, secretAccessKey);
      },
    ),
  secretAccessKey: Yup.string()
    .max(512)
    .test(
      'key-pair',
      'Enter the secret access key, or leave both keys empty',
      function check(value) {
        const { accessKeyId, secretAction } = this.parent;
        if (!String(accessKeyId ?? '').trim()) return true;
        return willHaveSecret(secretAction, value);
      },
    ),
  secretAction: Yup.string(),
});

/** SMTP / Amazon SES settings; nothing to check when a tenant uses the platform default. */
export const emailSettingsSchema = Yup.object({
  provider: Yup.string()
    .oneOf(Object.values(EMAIL_PROVIDERS))
    .required('Choose how e-mail is sent'),
  fromName: Yup.string()
    .trim()
    .max(80, 'From name must be at most 80 characters')
    .when('provider', {
      is: isProvider(EMAIL_PROVIDERS.PLATFORM),
      otherwise: (schema) => schema.required('From name is required'),
    }),
  fromAddress: Yup.string().when('provider', {
    is: isProvider(EMAIL_PROVIDERS.PLATFORM),
    then: (schema) => schema.strip(),
    otherwise: () => emailRule('From address'),
  }),
  replyTo: optionalEmailRule(),
  smtp: Yup.object().when('provider', {
    is: isProvider(EMAIL_PROVIDERS.SMTP),
    then: () => smtpSchema,
  }),
  ses: Yup.object().when('provider', {
    is: isProvider(EMAIL_PROVIDERS.SES),
    then: () => sesSchema,
  }),
});

export const testEmailSchema = Yup.object({ to: emailRule('Recipient') });
