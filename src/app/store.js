import { combineReducers, configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { ENV } from '@/config/env';
import { storageService } from '@/services/storageService';
import authReducer, { logout, sessionExpired } from '@/features/auth/authSlice';
import devicesReducer, { fetchDevices } from '@/features/auth/devicesSlice';
import { broadcastSignedOut } from './authSync';
import dashboardReducer from '@/features/dashboard/dashboardSlice';
import patientsReducer from '@/features/patients/patientSlice';
import appointmentsReducer from '@/features/appointments/appointmentSlice';
import doctorsReducer from '@/features/doctors/doctorSlice';
import billingReducer from '@/features/billing/billingSlice';
import uiReducer, { APPEARANCE_ACTIONS } from './slices/uiSlice';
import notificationsReducer from './slices/notificationSlice';

/**
 * Global state holds only app-level concerns and server data shared across screens.
 * Screen-local data (departments, beds, pharmacy, lab, staff, reports) uses `useApi`.
 */
const appReducer = combineReducers({
  auth: authReducer,
  devices: devicesReducer,
  ui: uiReducer,
  notifications: notificationsReducer,
  dashboard: dashboardReducer,
  patients: patientsReducer,
  appointments: appointmentsReducer,
  doctors: doctorsReducer,
  billing: billingReducer,
});

/** Wipe all cached server data on sign-out so the next user never sees it. */
const rootReducer = (state, action) => {
  if (action.type === logout.fulfilled.type || action.type === sessionExpired.type) {
    return appReducer({ ui: state?.ui, notifications: state?.notifications }, action);
  }
  return appReducer(state, action);
};

const createPreferencesListener = () => {
  const listener = createListenerMiddleware();
  listener.startListening({
    predicate: (action) => APPEARANCE_ACTIONS.includes(action.type),
    effect: (_, api) => {
      const { appearance, sidebarCollapsed } = api.getState().ui;
      storageService.setPreference('appearance', appearance);
      storageService.setPreference('sidebarCollapsed', sidebarCollapsed);
    },
  });
  // Right after sign-in (or a reload that restores the session), load this user's devices:
  // the API records each session's IP and user agent; the app reads them back.
  listener.startListening({
    predicate: (_, current, previous) =>
      current.auth.isAuthenticated && !previous.auth.isAuthenticated,
    effect: (_, api) => {
      api.dispatch(fetchDevices());
    },
  });
  // Signing out here signs out the other open tabs too.
  listener.startListening({
    actionCreator: logout.fulfilled,
    effect: () => broadcastSignedOut(),
  });
  return listener;
};

export const createAppStore = (preloadedState) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().prepend(createPreferencesListener().middleware),
    devTools: !ENV.isProduction,
  });

export const store = createAppStore();
