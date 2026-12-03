import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import { authService } from '@/features/auth/authService';

const { SETTINGS, PROFILE } = ENDPOINTS;

export const settingsService = {
  /** Organisation-wide preferences (hospital name, timezone, currency, ...). */
  getSettings: () => apiClient.get(SETTINGS),
  /** Requires `settings.write`. */
  updateSettings: (payload) => apiClient.put(SETTINGS, payload),

  /** The signed-in user's own profile. */
  getProfile: () => apiClient.get(PROFILE),
  updateProfile: (payload) => apiClient.put(PROFILE, payload),

  /** `{ [category]: { email, sms, inApp } }` */
  getNotificationPreferences: () => apiClient.get(`${PROFILE}/notifications`),
  updateNotificationPreferences: (preferences) =>
    apiClient.put(`${PROFILE}/notifications`, preferences),

  changePassword: authService.changePassword,
};
