import { createSlice } from '@reduxjs/toolkit';
import {
  APPEARANCE_OPTIONS,
  CUSTOM_COLOR_KEY,
  DEFAULT_APPEARANCE,
  THEME_MODES,
} from '@/config/theme.config';
import { storageService } from '@/services/storageService';
import { normalizeHex } from '@/utils/color';

const systemPrefersDark = () =>
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);

const resolveTheme = (mode, prefersDark) =>
  mode === THEME_MODES.SYSTEM ? (prefersDark ? 'dark' : 'light') : mode;

/** Keep only known keys with allowed values; anything else falls back to the default. */
const sanitizeAppearance = (candidate = {}) => {
  const result = { ...DEFAULT_APPEARANCE };
  Object.entries(APPEARANCE_OPTIONS).forEach(([key, allowed]) => {
    if (allowed.includes(candidate[key])) result[key] = candidate[key];
  });
  result.customColor = normalizeHex(candidate.customColor) ?? DEFAULT_APPEARANCE.customColor;
  return result;
};

const loadAppearance = () => {
  const preferences = storageService.getPreferences();
  // Migrate the older `theme: 'light'|'dark'` preference.
  const legacyMode =
    preferences.theme && !preferences.appearance ? { mode: preferences.theme } : {};
  return sanitizeAppearance({ ...legacyMode, ...preferences.appearance });
};

const createInitialState = () => {
  const appearance = loadAppearance();
  const prefersDark = systemPrefersDark();
  return {
    appearance,
    systemPrefersDark: prefersDark,
    /** Resolved theme actually applied: 'light' | 'dark'. */
    theme: resolveTheme(appearance.mode, prefersDark),
    sidebarCollapsed: Boolean(storageService.getPreferences().sidebarCollapsed),
    mobileSidebarOpen: false,
    commandPaletteOpen: false,
    customizerOpen: false,
  };
};

const applyMode = (state, mode) => {
  if (!APPEARANCE_OPTIONS.mode.includes(mode)) return;
  state.appearance.mode = mode;
  state.theme = resolveTheme(mode, state.systemPrefersDark);
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: createInitialState,
  reducers: {
    /** 'light' | 'dark' | 'system' */
    setThemeMode(state, action) {
      applyMode(state, action.payload);
    },
    /** Kept for existing callers - same as setThemeMode. */
    setTheme(state, action) {
      applyMode(state, action.payload);
    },
    toggleTheme(state) {
      applyMode(state, state.theme === 'dark' ? THEME_MODES.LIGHT : THEME_MODES.DARK);
    },
    systemThemeChanged(state, action) {
      state.systemPrefersDark = action.payload;
      state.theme = resolveTheme(state.appearance.mode, action.payload);
    },
    /** Partial update, e.g. `setAppearance({ density: 'compact' })`. Invalid values are ignored. */
    setAppearance(state, action) {
      const next = sanitizeAppearance({ ...state.appearance, ...action.payload });
      if (action.payload.customColor && normalizeHex(action.payload.customColor)) {
        next.color = CUSTOM_COLOR_KEY;
      }
      state.appearance = next;
      state.theme = resolveTheme(next.mode, state.systemPrefersDark);
    },
    resetAppearance(state) {
      state.appearance = { ...DEFAULT_APPEARANCE };
      state.theme = resolveTheme(DEFAULT_APPEARANCE.mode, state.systemPrefersDark);
    },
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setMobileSidebarOpen(state, action) {
      state.mobileSidebarOpen = action.payload;
    },
    setCommandPaletteOpen(state, action) {
      state.commandPaletteOpen = action.payload;
    },
    setCustomizerOpen(state, action) {
      state.customizerOpen = action.payload;
    },
  },
});

export const {
  setThemeMode,
  setTheme,
  toggleTheme,
  systemThemeChanged,
  setAppearance,
  resetAppearance,
  toggleSidebar,
  setMobileSidebarOpen,
  setCommandPaletteOpen,
  setCustomizerOpen,
} = uiSlice.actions;

/** Actions whose result is persisted as a device preference. */
export const APPEARANCE_ACTIONS = [
  setThemeMode.type,
  setTheme.type,
  toggleTheme.type,
  setAppearance.type,
  resetAppearance.type,
  toggleSidebar.type,
];

export const selectTheme = (state) => state.ui.theme;
export const selectAppearance = (state) => state.ui.appearance;
export const selectSidebarCollapsed = (state) => state.ui.sidebarCollapsed;
export const selectMobileSidebarOpen = (state) => state.ui.mobileSidebarOpen;
export const selectCommandPaletteOpen = (state) => state.ui.commandPaletteOpen;
export const selectCustomizerOpen = (state) => state.ui.customizerOpen;

export default uiSlice.reducer;
