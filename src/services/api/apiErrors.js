/**
 * Error codes the UI branches on. `error.code` from the API is stable; `error.message`
 * is written for end users.
 */
export const API_ERRORS = Object.freeze({
  INVALID_CREDENTIALS: 'invalid_credentials',
  MFA_ENROLLMENT_REQUIRED: 'mfa_enrollment_required',
  MFA_REQUIRED: 'mfa_required',
  PASSWORD_CHANGE_REQUIRED: 'password_change_required',
  INVALID_MFA_CODE: 'invalid_mfa_code',
  SESSION_EXPIRED: 'session_expired',
  UNAUTHENTICATED: 'unauthenticated',
  CSRF_FAILED: 'csrf_failed',
  ORGANIZATION_REQUIRED: 'organization_required',
  ORGANIZATION_ACCESS_DENIED: 'organization_access_denied',
  FORBIDDEN: 'forbidden',
  REAUTHENTICATION_REQUIRED: 'reauthentication_required',
  VALIDATION_FAILED: 'validation_failed',
  MFA_NOT_PENDING: 'mfa_not_pending',
  MFA_ALREADY_ENROLLED: 'mfa_already_enrolled',
  MFA_ENROLLMENT_NOT_STARTED: 'mfa_enrollment_not_started',
  RATE_LIMITED: 'rate_limited',
  INTERNAL_ERROR: 'internal_error',
});

/** 401 codes that mean "you are signed out". */
export const SESSION_ENDING_CODES = [API_ERRORS.SESSION_EXPIRED, API_ERRORS.UNAUTHENTICATED];

/** Codes that mean "finish signing in first" (MFA, or setting your own password). */
export const MFA_ROUTING_CODES = [
  API_ERRORS.MFA_REQUIRED,
  API_ERRORS.MFA_ENROLLMENT_REQUIRED,
  API_ERRORS.PASSWORD_CHANGE_REQUIRED,
];

/** Secure-channel problems (unknown / expired key) are fixed by opening a new channel. */
export const isChannelError = (code = '') =>
  code.startsWith('encryption') || code.includes('channel') || code === 'decryption_failed';
