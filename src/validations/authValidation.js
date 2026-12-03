import * as Yup from 'yup';
import {
  accountPasswordRule,
  confirmPasswordRule,
  emailRule,
  nameRule,
  phoneRule,
  requiredString,
  strongPasswordRule,
} from './commonValidation';

/**
 * Sign-in only checks presence: the API answers every failure with the same
 * "Invalid email or password", so the form must not hint at password rules.
 */
export const loginSchema = Yup.object({
  email: emailRule(),
  password: Yup.string().max(128).required('Password is required'),
});

export const loginInitialValues = { email: '', password: '' };

export const signupSchema = Yup.object({
  firstName: nameRule('First name'),
  lastName: nameRule('Last name'),
  email: emailRule(),
  phone: phoneRule(),
  organization: requiredString('Hospital/Organization', 120),
  password: strongPasswordRule(),
  confirmPassword: confirmPasswordRule(),
  acceptTerms: Yup.boolean().oneOf([true], 'You must accept the terms and conditions'),
});

export const signupInitialValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  organization: '',
  password: '',
  confirmPassword: '',
  acceptTerms: false,
};

/** 6-digit authenticator-app code (MFA setup and sign-in). */
export const mfaCodeSchema = Yup.object({
  code: Yup.string()
    .required('Enter the 6-digit code from your authenticator app')
    .matches(/^\d+$/, 'The code contains digits only')
    .length(6, 'Enter all 6 digits'),
});

/** Single-use recovery code, e.g. ABCD-EFGH-JKMN-PQRS (case and dashes are ignored). */
export const recoveryCodeSchema = Yup.object({
  recoveryCode: Yup.string()
    .trim()
    .required('Enter one of your recovery codes')
    .max(32, 'Recovery codes are at most 32 characters')
    .matches(/^[A-Za-z0-9\s-]+$/, 'Recovery codes contain letters, numbers and dashes'),
});

export const forgotPasswordSchema = Yup.object({ email: emailRule() });

/** New account password (reset link, first sign-in). Field names match the API's `newPassword`. */
export const newPasswordSchema = Yup.object({
  newPassword: accountPasswordRule(),
  confirmPassword: confirmPasswordRule('newPassword'),
});

export const newPasswordInitialValues = { newPassword: '', confirmPassword: '' };

/** Reset tokens are 43 URL-safe base64 characters (the part after `#token=` in the email link). */
export const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const changePasswordSchema = Yup.object({
  currentPassword: Yup.string().required('Current password is required'),
  newPassword: strongPasswordRule('New password').notOneOf(
    [Yup.ref('currentPassword')],
    'New password must be different from the current password',
  ),
  confirmPassword: confirmPasswordRule('newPassword'),
});
