import { readStorage, writeStorage } from '@/utils/storage';

/**
 * Device preferences only (theme, layout, sidebar). Authentication is never stored in the
 * browser: the session is an HttpOnly cookie and the CSRF token lives in memory.
 */
const PREFERENCES_KEY = 'hms.preferences';

export const storageService = {
  getPreferences() {
    return readStorage(PREFERENCES_KEY, {}, 'local');
  },

  setPreference(key, value) {
    writeStorage(PREFERENCES_KEY, { ...this.getPreferences(), [key]: value }, 'local');
  },
};
