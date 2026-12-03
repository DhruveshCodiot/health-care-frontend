import { useAuthActions } from '@/features/auth/authHooks';

/**
 * App-wide auth hook.
 * Session fields (sessionState, user, organization, organizations, idleExpiresAt, …) plus
 * actions: login, verifyMfa, confirmEnrollment, selectOrganization, refreshSession,
 * reloadSession, acknowledgeRecoveryCodes, logout, signup, clearError, clearSignedOutReason.
 */
export const useAuth = () => useAuthActions();
