import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import apiClient from '@/services/apiClient';
import { API_ERRORS } from '@/services/api/apiErrors';
import { mockDomainSession } from '@/services/mockDomainSession';
import { normalizeError } from '@/utils/error';
import { authService } from './authService';
import { MOCK_DOMAIN_USERS, SESSION_STATES, toSessionState } from './sessionMapping';

/**
 * Sign-in state for the API's cookie session. Everything here is memory only: the
 * session itself is an HttpOnly cookie and the CSRF token lives in the API client.
 * A page reload restores state with GET /auth/session (see `bootstrapSession`).
 */
const signedOutState = {
  initialized: true,
  sessionState: null,
  isAuthenticated: false,
  user: null,
  organization: null,
  organizations: [],
  idleExpiresAt: null,
  absoluteExpiresAt: null,
  recoveryCodesRemaining: null,
  /** Shown once after MFA enrollment; cleared when the user confirms they saved them. */
  recoveryCodes: null,
};

const initialState = {
  ...signedOutState,
  initialized: false,
  loading: false,
  error: null,
  /** Why the API ended the session (`session_expired` / `unauthenticated`), for the login page. */
  signedOutReason: null,
};

/** Keep the mock hospital-data API's caller in step with the session. */
const syncMockDomainUser = (view) => {
  const session = toSessionState(view);
  const userId = view.state === SESSION_STATES.ACTIVE ? MOCK_DOMAIN_USERS[session.user.role] : null;
  mockDomainSession.setUser(userId);
  return view;
};

/** Wrap a session-view call: returns the view, rejects with an AppError. */
const sessionThunk = (type, call) =>
  createAsyncThunk(type, async (arg, { rejectWithValue }) => {
    try {
      const { data } = await call(arg);
      return syncMockDomainUser(data);
    } catch (error) {
      return rejectWithValue(normalizeError(error));
    }
  });

/** App start / reload: 401 simply means signed out. */
export const bootstrapSession = createAsyncThunk(
  'auth/bootstrapSession',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await authService.getSession();
      return syncMockDomainUser(data);
    } catch (error) {
      if (error.status === 401) {
        mockDomainSession.clear();
        return null;
      }
      return rejectWithValue(normalizeError(error));
    }
  },
);

/** "Stay signed in" / keep-alive: any API call resets the idle timer. */
export const refreshSession = sessionThunk('auth/refreshSession', () => authService.getSession());
export const login = sessionThunk('auth/login', (credentials) => authService.login(credentials));
export const verifyMfa = sessionThunk('auth/verifyMfa', (payload) =>
  authService.verifyMfa(payload),
);
export const confirmEnrollment = sessionThunk('auth/confirmEnrollment', (code) =>
  authService.confirmEnrollment(code),
);
export const selectOrganization = sessionThunk('auth/selectOrganization', (organizationId) =>
  authService.selectOrganization(organizationId),
);
export const setInitialPassword = sessionThunk('auth/setInitialPassword', (payload) =>
  authService.setInitialPassword(payload),
);
/** The signed-in user's own name / photo; the answer is the updated session. */
export const updateProfile = sessionThunk('auth/updateProfile', (payload) =>
  authService.updateProfile(payload),
);

/**
 * Sign out this device, or every device with `{ everywhere: true }`. The server revokes the
 * session even if this response is lost; always clear locally.
 */
export const logout = createAsyncThunk('auth/logout', async ({ everywhere = false } = {}) => {
  try {
    await (everywhere ? authService.logoutAll() : authService.logout());
  } catch {
    /* Signing out locally must always succeed. */
  } finally {
    apiClient.reset();
    mockDomainSession.clear();
  }
});

/** Self-service signup (mock API; real accounts are created by invitation). */
export const signup = createAsyncThunk('auth/signup', async (payload, { rejectWithValue }) => {
  try {
    const response = await authService.signup(payload);
    return response.data;
  } catch (error) {
    return rejectWithValue(normalizeError(error));
  }
});

const applyView = (state, view) => {
  Object.assign(state, toSessionState(view));
  state.isAuthenticated = view.state === SESSION_STATES.ACTIVE;
  state.initialized = true;
  state.loading = false;
  state.signedOutReason = null;
};

const SESSION_VIEW_THUNKS = [
  login,
  verifyMfa,
  selectOrganization,
  setInitialPassword,
  refreshSession,
  updateProfile,
];

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** The API ended the session (or another tab signed out). */
    sessionExpired(state, action) {
      Object.assign(state, signedOutState);
      state.signedOutReason = action.payload ?? API_ERRORS.UNAUTHENTICATED;
    },
    /** User confirmed the recovery codes are stored; they are dropped from memory. */
    acknowledgeRecoveryCodes(state) {
      state.recoveryCodes = null;
    },
    userUpdated(state, action) {
      state.user = { ...state.user, ...action.payload };
    },
    clearAuthError(state) {
      state.error = null;
    },
    clearSignedOutReason(state) {
      state.signedOutReason = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.fulfilled, (state, action) => {
        if (action.payload) applyView(state, action.payload);
        else Object.assign(state, signedOutState);
      })
      .addCase(bootstrapSession.rejected, (state, action) => {
        Object.assign(state, signedOutState);
        state.error = action.payload ?? normalizeError(action.error);
      })
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? normalizeError(action.error);
      })
      .addCase(confirmEnrollment.fulfilled, (state, action) => {
        applyView(state, action.payload);
        state.recoveryCodes = action.payload.recoveryCodes ?? null;
      })
      .addCase(logout.fulfilled, (state, action) => {
        Object.assign(state, signedOutState);
        state.signedOutReason = action.meta.arg?.everywhere ? 'signed_out_everywhere' : null;
        state.error = null;
      })
      .addCase(signup.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(signup.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(signup.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? normalizeError(action.error);
      })
      .addMatcher(
        (action) => SESSION_VIEW_THUNKS.some((thunk) => thunk.fulfilled.match(action)),
        (state, action) => applyView(state, action.payload),
      );
  },
});

export const {
  sessionExpired,
  acknowledgeRecoveryCodes,
  userUpdated,
  clearAuthError,
  clearSignedOutReason,
} = authSlice.actions;

export const selectAuth = (state) => state.auth;
export const selectCurrentUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectAuthInitialized = (state) => state.auth.initialized;
export const selectIdleExpiresAt = (state) => state.auth.idleExpiresAt;
export const selectAbsoluteExpiresAt = (state) => state.auth.absoluteExpiresAt;

export default authSlice.reducer;
