import { addToast } from '@/app/slices/notificationSlice';
import { SIGNED_OUT_MESSAGES } from '@/features/auth/authFlow';
import { bootstrapSession, sessionExpired } from '@/features/auth/authSlice';
import { requestReauthentication } from '@/features/auth/reauth';
import apiClient from '@/services/apiClient';
import { API_ERRORS } from '@/services/api/apiErrors';

const CHANNEL_NAME = 'hms-auth';
const SIGNED_OUT = 'signed-out';

const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL_NAME) : null;

/** Tell other tabs this tab signed out (called by the store on logout). */
export const broadcastSignedOut = () => channel?.postMessage(SIGNED_OUT);

/**
 * Wire the API client to the store:
 * - 401 session_expired / unauthenticated on any call -> signed out (the login page says why);
 * - mfa_required / mfa_enrollment_required -> reload the session so the guards route on `state`;
 * - reauthentication_required -> "Confirm it's you" dialog, then the request is retried;
 * - a sign-out in another tab signs this tab out immediately (it would also get a 401 on its
 *   next call, since all tabs share the session cookie).
 */
export const setupAuthSync = (store) => {
  apiClient.configure({
    onSignedOut: (code) => {
      const { auth } = store.getState();
      if (!auth.sessionState) return; // already signed out (e.g. the 401 from app start)
      const wasActive = auth.isAuthenticated;
      store.dispatch(sessionExpired(code));
      if (wasActive && code === API_ERRORS.SESSION_EXPIRED) {
        store.dispatch(
          addToast({
            type: 'warning',
            title: 'Session expired',
            message: SIGNED_OUT_MESSAGES[code],
          }),
        );
      }
    },
    onMfaRequired: () => store.dispatch(bootstrapSession()),
    onReauthRequired: requestReauthentication,
  });

  if (channel) {
    channel.onmessage = (event) => {
      if (event.data !== SIGNED_OUT || !store.getState().auth.sessionState) return;
      apiClient.reset();
      store.dispatch(sessionExpired(API_ERRORS.UNAUTHENTICATED));
    };
  }
};
