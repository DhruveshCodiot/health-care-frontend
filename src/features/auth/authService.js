import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

const { AUTH } = ENDPOINTS;

/**
 * Sign-in, session and account calls. Each resolves to `{ data, message }`; `data` is the
 * session view `{ state, user, csrfToken, idleExpiresAt, absoluteExpiresAt, organization,
 * organizations }` unless noted.
 */
export const authService = {
  /** Current session in any state; 401 when signed out. */
  getSession: () => apiClient.get(AUTH.SESSION),

  /** Password step -> state `mfa_pending` or `mfa_enrollment`. */
  login: ({ email, password }) => apiClient.post(AUTH.LOGIN, { email, password }),

  /** First sign-in, step 1 -> `{ secret, otpauthUri }` (not a session view). */
  startEnrollment: () => apiClient.post(AUTH.MFA_ENROLLMENT),

  /** First sign-in, step 2 -> active session view + `recoveryCodes` (shown once). */
  confirmEnrollment: (code) => apiClient.post(AUTH.MFA_ENROLLMENT_CONFIRM, { code }),

  /** Returning user: authenticator `code` OR single-use `recoveryCode`. */
  verifyMfa: ({ code, recoveryCode }) =>
    apiClient.post(AUTH.MFA_VERIFY, recoveryCode ? { recoveryCode } : { code }),

  /** Practice picker. */
  selectOrganization: (organizationId) =>
    apiClient.post(AUTH.SELECT_ORGANIZATION, { organizationId }),

  /** State `password_change_required` (temporary password) -> MFA enrollment or verify. */
  setInitialPassword: ({ newPassword }) => apiClient.post(AUTH.INITIAL_PASSWORD, { newPassword }),

  /**
   * Your own profile: any of `{ fullName, imageId }` (`imageId` = a file from POST /files,
   * folder `user-avatars`; null removes the photo). Any role. Resolves to the session view.
   */
  updateProfile: (payload) => apiClient.patch(AUTH.PROFILE, payload),

  logout: () => apiClient.post(AUTH.LOGOUT),

  /** `{ password, code }` - unlocks sensitive actions (403 reauthentication_required) for 15 min. */
  reauthenticate: ({ password, code }) => apiClient.post(AUTH.REAUTHENTICATE, { password, code }),

  /** Ends every session of this user, this one included. */
  logoutAll: () => apiClient.post(AUTH.LOGOUT_ALL),

  /** Always 202 (never reveals whether the account exists); `data` is null. */
  forgotPassword: ({ email }) => apiClient.post(AUTH.FORGOT_PASSWORD, { email }),

  /** Single-use emailed token; ends all sessions. `data` is null. */
  resetPassword: ({ token, newPassword }) =>
    apiClient.post(AUTH.RESET_PASSWORD, { token, newPassword }),

  /**
   * Signed-in devices -> `[{ id, current, lastSeenAt, authenticatedAt, ip, userAgent }]`.
   * The server records IP and user agent itself; the client never sends them.
   */
  listSessions: () => apiClient.get(AUTH.SESSIONS),

  endSession: (sessionId) => apiClient.delete(`${AUTH.SESSIONS}/${encodeURIComponent(sessionId)}`),

  // Not on the backend yet (answered by the mock API).
  signup: (payload) => apiClient.post(AUTH.SIGNUP, payload),
  changePassword: ({ currentPassword, newPassword }) =>
    apiClient.post(AUTH.CHANGE_PASSWORD, { currentPassword, newPassword }),
};
