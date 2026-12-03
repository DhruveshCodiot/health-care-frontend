/** User-facing copy. Keep wording consistent and never surface raw backend errors. */
export const MESSAGES = Object.freeze({
  GENERIC_ERROR: 'Something went wrong. Please try again.',
  VALIDATION_ERROR: 'Please correct the highlighted fields.',
  NETWORK_ERROR: 'Unable to reach the server. Check your connection and try again.',
  TIMEOUT_ERROR: 'The request took too long. Please try again.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: "You don't have permission to perform this action.",
  NOT_FOUND: 'The requested record could not be found.',
  CONFLICT: 'This record conflicts with an existing one.',
  RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
  SERVER_ERROR: 'The server encountered a problem. Please try again shortly.',
  SERVICE_UNAVAILABLE: 'The service is temporarily unavailable. Please try again later.',

  SESSION_EXPIRED: 'Session expired',
  LOGIN_SUCCESS: 'Welcome back!',
  LOGOUT_SUCCESS: 'You have been signed out.',
  SIGNUP_SUCCESS: 'Account created successfully. Please sign in.',
  FORGOT_PASSWORD_SENT: 'If an account exists for that email, a reset link has been sent.',
  RESET_PASSWORD_SUCCESS: 'Your password has been reset. Please sign in.',
  PASSWORD_CHANGED: 'Password updated successfully',

  CREATED: (entity) => `${entity} created successfully`,
  UPDATED: (entity) => `${entity} updated successfully`,
  DELETED: (entity) => `${entity} deleted successfully`,
  LOAD_FAILED: (entity) => `Unable to load ${entity}`,
  CONFIRM_DELETE_TITLE: (entity) => `Delete ${entity}?`,
  CONFIRM_DELETE_MESSAGE: 'This action cannot be undone.',
});
