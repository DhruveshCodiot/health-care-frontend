import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import apiClient from '@/services/apiClient';
import { normalizeError } from '@/utils/error';
import { authService } from './authService';
import {
  acknowledgeRecoveryCodes,
  bootstrapSession,
  clearAuthError,
  clearSignedOutReason,
  confirmEnrollment,
  login,
  logout,
  refreshSession,
  selectAuth,
  selectOrganization,
  sessionExpired,
  setInitialPassword,
  signup,
  verifyMfa,
} from './authSlice';

/**
 * Password recovery calls (forgot / reset on the API; change password is still mocked).
 * One-off requests with no shared state, so they stay out of Redux.
 */
export const usePasswordRecovery = () => {
  const store = useStore();
  return useMemo(() => {
    const call = (fn) => async (payload) => {
      try {
        return await fn(payload);
      } catch (error) {
        throw normalizeError(error);
      }
    };
    const resetPassword = call(authService.resetPassword);
    return {
      requestReset: call(authService.forgotPassword),
      /** A reset ends every session; if this browser was signed in, sign it out too. */
      resetPassword: async (payload) => {
        const response = await resetPassword(payload);
        if (store.getState().auth.sessionState) {
          apiClient.reset();
          store.dispatch(sessionExpired('password_reset'));
        }
        return response;
      },
      changePassword: call(authService.changePassword),
    };
  }, [store]);
};

/**
 * Auth state + actions. Actions return `unwrap()`-ed promises: they resolve with the
 * session view and reject with an AppError whose `code` is the API's `error.code`.
 */
export const useAuthActions = () => {
  const dispatch = useDispatch();
  const auth = useSelector(selectAuth);

  const actions = useMemo(
    () => ({
      login: (credentials) => dispatch(login(credentials)).unwrap(),
      verifyMfa: (payload) => dispatch(verifyMfa(payload)).unwrap(),
      confirmEnrollment: (code) => dispatch(confirmEnrollment(code)).unwrap(),
      selectOrganization: (organizationId) => dispatch(selectOrganization(organizationId)).unwrap(),
      setInitialPassword: (payload) => dispatch(setInitialPassword(payload)).unwrap(),
      refreshSession: () => dispatch(refreshSession()).unwrap(),
      reloadSession: () => dispatch(bootstrapSession()).unwrap(),
      acknowledgeRecoveryCodes: () => dispatch(acknowledgeRecoveryCodes()),
      logout: () => dispatch(logout()).unwrap(),
      logoutEverywhere: () => dispatch(logout({ everywhere: true })).unwrap(),
      signup: (payload) => dispatch(signup(payload)).unwrap(),
      clearError: () => dispatch(clearAuthError()),
      clearSignedOutReason: () => dispatch(clearSignedOutReason()),
    }),
    [dispatch],
  );

  return { ...auth, ...actions };
};

/**
 * MFA enrollment step 1. Starts enrollment once per mount (the API issues a new secret on
 * every call) and keeps the secret in component memory only.
 */
export const useMfaEnrollment = () => {
  const [enrollment, setEnrollment] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const startedRef = useRef(false);

  const start = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await authService.startEnrollment();
      setEnrollment(data);
    } catch (rawError) {
      setError(normalizeError(rawError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    start();
  }, [start]);

  return { enrollment, loading, error, retry: start };
};
