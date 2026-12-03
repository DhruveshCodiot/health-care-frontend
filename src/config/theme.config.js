/** Appearance options for the Customize panel. Values are persisted per device. */

export const THEME_MODES = Object.freeze({ LIGHT: 'light', DARK: 'dark', SYSTEM: 'system' });

export const CUSTOM_COLOR_KEY = 'custom';

/** Brand colour presets. Each is the light-mode primary; dark-mode steps are derived. */
export const COLOR_PRESETS = Object.freeze([
  { key: 'teal', label: 'Teal', value: '#0d9488' },
  { key: 'blue', label: 'Medical Blue', value: '#2563eb' },
  { key: 'sage', label: 'Sage', value: '#4d7c5f' },
  { key: 'slate', label: 'Slate', value: '#475569' },
]);

export const DENSITIES = Object.freeze({
  COMPACT: 'compact',
  COMFORTABLE: 'comfortable',
  SPACIOUS: 'spacious',
});
export const LAYOUTS = Object.freeze({ SIDEBAR: 'sidebar', TOP_NAV: 'topnav' });
export const CONTAINERS = Object.freeze({ FLUID: 'fluid', BOXED: 'boxed' });
export const DIRECTIONS = Object.freeze({ LTR: 'ltr', RTL: 'rtl' });

/**
 * Visual design language. `classic` is the original dashboard look; `studio` is the warmer
 * editorial look (serif display type, paper background, pill controls, stipple-gradient
 * hero panels); `glass` is frosted translucent panels over a soft colour mesh. All are
 * pure token sets over the same components - see styles/designs.css.
 */
export const DESIGNS = Object.freeze({ STUDIO: 'studio', GLASS: 'glass', CLASSIC: 'classic' });

export const DEFAULT_APPEARANCE = Object.freeze({
  design: DESIGNS.GLASS,
  mode: THEME_MODES.SYSTEM,
  color: 'blue',
  customColor: '#7c3aed',
  density: DENSITIES.COMFORTABLE,
  layout: LAYOUTS.SIDEBAR,
  container: CONTAINERS.FLUID,
  direction: DIRECTIONS.LTR,
});

/** Allowed values per appearance key - used to validate persisted / dispatched values. */
export const APPEARANCE_OPTIONS = Object.freeze({
  design: Object.values(DESIGNS),
  mode: Object.values(THEME_MODES),
  color: [...COLOR_PRESETS.map((preset) => preset.key), CUSTOM_COLOR_KEY],
  density: Object.values(DENSITIES),
  layout: Object.values(LAYOUTS),
  container: Object.values(CONTAINERS),
  direction: Object.values(DIRECTIONS),
});

/** Surfaces the primary colour is checked against (must match styles/variables.css). */
export const THEME_SURFACES = Object.freeze({ light: '#ffffff', dark: '#161615' });
