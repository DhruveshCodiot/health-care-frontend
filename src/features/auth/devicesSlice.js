import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { normalizeError } from '@/utils/error';
import { parseUserAgent } from '@/utils/userAgent';
import { authService } from './authService';

/**
 * The user's signed-in devices (GET /auth/sessions), loaded right after sign-in and on the
 * Security page. The API records each session's IP and user agent itself from the request;
 * the app only reads them back. Memory only - cleared on sign-out with the rest of the store.
 */

/** API session item -> what the UI shows. */
export const toDevice = (session) => ({
  id: session.id,
  current: Boolean(session.current),
  ip: session.ip ?? null,
  userAgent: session.userAgent ?? '',
  ...parseUserAgent(session.userAgent),
  signedInAt: session.authenticatedAt ?? null,
  lastActiveAt: session.lastSeenAt ?? null,
});

/** "Chrome 141 on Windows" */
export const deviceLabel = (device) => `${device.browser} on ${device.os}`;

export const fetchDevices = createAsyncThunk(
  'devices/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await authService.listSessions();
      return (data ?? []).map(toDevice);
    } catch (error) {
      return rejectWithValue(normalizeError(error));
    }
  },
  // One request at a time (sign-in and the Security page can both ask).
  { condition: (_, { getState }) => getState().devices.status !== 'loading' },
);

/** End one of my other sessions; that device has to sign in again. */
export const signOutDevice = createAsyncThunk(
  'devices/signOut',
  async (sessionId, { rejectWithValue }) => {
    try {
      await authService.endSession(sessionId);
      return sessionId;
    } catch (error) {
      return rejectWithValue(normalizeError(error));
    }
  },
);

const initialState = {
  /** @type {ReturnType<typeof toDevice>[]} */
  items: [],
  status: 'idle', // idle | loading | succeeded | failed
  error: null,
  loadedAt: null,
};

const devicesSlice = createSlice({
  name: 'devices',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDevices.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchDevices.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
        state.loadedAt = new Date().toISOString();
      })
      .addCase(fetchDevices.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? normalizeError(action.error);
      })
      .addCase(signOutDevice.fulfilled, (state, action) => {
        state.items = state.items.filter((device) => device.id !== action.payload);
      });
  },
});

export const selectDevices = (state) => state.devices.items;
export const selectDevicesState = (state) => state.devices;
/** This browser's session: `{ ip, browser, os, deviceType, signedInAt, ... }` or null. */
export const selectCurrentDevice = (state) =>
  state.devices.items.find((device) => device.current) ?? null;

export default devicesSlice.reducer;
