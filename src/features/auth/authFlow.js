import { ROUTES } from '@/constants/routes';
import { SESSION_STATES } from './sessionMapping';

/**
 * Where the user must be, derived only from the session state the API returned
 * ("route on state, never on which screen you think the user is on").
 *
 * @returns {string|null} an auth-step route, or null when the user may use the app.
 *   Returns undefined while the session is still being restored.
 */
export const getAuthStep = (auth) => {
  if (!auth.initialized) return undefined;
  if (auth.recoveryCodes) return ROUTES.MFA_RECOVERY_CODES;

  switch (auth.sessionState) {
    case SESSION_STATES.PASSWORD_CHANGE_REQUIRED:
      return ROUTES.SET_PASSWORD;
    case SESSION_STATES.MFA_ENROLLMENT:
      return ROUTES.MFA_SETUP;
    case SESSION_STATES.MFA_PENDING:
      return ROUTES.MFA_VERIFY;
    case SESSION_STATES.ACTIVE: {
      const { user, organization, organizations } = auth;
      // Platform staff work in the platform console, outside any organization.
      if (user?.isPlatformStaff) return null;
      if (!organization) {
        return organizations.length > 0 ? ROUTES.SELECT_PRACTICE : ROUTES.NO_ACCESS;
      }
      if (!user?.role) return ROUTES.NO_ACCESS;
      return null;
    }
    default:
      return ROUTES.LOGIN;
  }
};

/** Friendly line for the login screen after the API ended the session. */
export const SIGNED_OUT_MESSAGES = Object.freeze({
  session_expired: 'Your session timed out. Please sign in again.',
  unauthenticated: 'You have been signed out. Please sign in again.',
  password_reset:
    'Your password was changed and every device was signed out. Sign in with your new password.',
  signed_out_everywhere: 'You were signed out on every device.',
});
