import { COLOR_PRESETS, CUSTOM_COLOR_KEY, DEFAULT_APPEARANCE } from '@/config/theme.config';
import { buildPrimaryTokens } from '@/utils/color';
import { systemThemeChanged } from './slices/uiSlice';

/** Brand colour hex for the current appearance (preset or custom). */
export const resolveBrandColor = (appearance) =>
  appearance.color === CUSTOM_COLOR_KEY
    ? appearance.customColor
    : (COLOR_PRESETS.find((preset) => preset.key === appearance.color)?.value ??
      COLOR_PRESETS.find((preset) => preset.key === DEFAULT_APPEARANCE.color).value);

/**
 * Mirror appearance state onto `<html>`: `data-theme`, `data-design`, `data-density`, `data-layout`,
 * `data-container`, `dir`, and the primary-colour tokens. Runs as a store subscriber
 * (synchronously on dispatch) so token-driven consumers such as charts read fresh values
 * on their next render. Also follows the OS colour scheme for "System" mode.
 */
export const syncAppearanceToDocument = (store) => {
  const root = document.documentElement;
  let lastKey = null;

  const apply = () => {
    const { theme, appearance } = store.getState().ui;
    const key = `${theme}|${JSON.stringify(appearance)}`;
    if (key === lastKey) return;
    lastKey = key;

    root.dataset.theme = theme;
    root.dataset.design = appearance.design;
    root.dataset.density = appearance.density;
    root.dataset.layout = appearance.layout;
    root.dataset.container = appearance.container;
    root.dir = appearance.direction;

    const tokens = buildPrimaryTokens(resolveBrandColor(appearance), theme);
    Object.entries(tokens).forEach(([name, value]) => root.style.setProperty(name, value));

    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0f0f0e' : tokens['--color-primary']);
  };

  apply();
  const unsubscribe = store.subscribe(apply);

  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const handleSystemChange = (event) => store.dispatch(systemThemeChanged(event.matches));
  media?.addEventListener?.('change', handleSystemChange);

  return () => {
    unsubscribe();
    media?.removeEventListener?.('change', handleSystemChange);
  };
};
