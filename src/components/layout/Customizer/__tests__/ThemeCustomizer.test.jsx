import { screen } from '@testing-library/react';
import { createAppStore } from '@/app/store';
import {
  resetAppearance,
  setAppearance,
  setThemeMode,
  systemThemeChanged,
} from '@/app/slices/uiSlice';
import { syncAppearanceToDocument } from '@/app/theme';
import { DEFAULT_APPEARANCE, THEME_SURFACES } from '@/config/theme.config';
import { contrastRatio, ensureContrast, normalizeHex, buildPrimaryTokens } from '@/utils/color';
import { renderWithProviders } from '@/test/testUtils';
import ThemeCustomizer from '../ThemeCustomizer';

describe('color utils', () => {
  it('normalises hex values', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('2563eb')).toBe('#2563eb');
    expect(normalizeHex('blue')).toBeNull();
  });

  it('darkens light brand colours until text is readable on white', () => {
    const yellow = '#facc15';
    expect(contrastRatio(yellow, '#ffffff')).toBeLessThan(4.5);
    expect(contrastRatio(ensureContrast(yellow, '#ffffff'), '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('derives primary tokens with a readable on-primary text colour', () => {
    const light = buildPrimaryTokens('#2563eb', 'light');
    expect(light['--color-primary']).toBe('#2563eb');
    expect(light['--color-primary-contrast']).toBe('#ffffff');
    const dark = buildPrimaryTokens('#2563eb', 'dark');
    expect(contrastRatio(dark['--color-primary'], THEME_SURFACES.dark)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(dark['--color-primary-contrast'], dark['--color-primary']),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe('appearance state', () => {
  it('resolves system mode from the OS preference', () => {
    const store = createAppStore();
    store.dispatch(setThemeMode('system'));
    store.dispatch(systemThemeChanged(true));
    expect(store.getState().ui.theme).toBe('dark');
    store.dispatch(systemThemeChanged(false));
    expect(store.getState().ui.theme).toBe('light');
  });

  it('ignores invalid values and selects custom when a custom colour is set', () => {
    const store = createAppStore();
    store.dispatch(setAppearance({ density: 'enormous', customColor: '#e11d48' }));
    const { appearance } = store.getState().ui;
    expect(appearance.density).toBe(DEFAULT_APPEARANCE.density);
    expect(appearance.color).toBe('custom');
    expect(appearance.customColor).toBe('#e11d48');
  });

  it('persists preferences and restores them in a new store', () => {
    const store = createAppStore();
    store.dispatch(setAppearance({ density: 'compact', layout: 'topnav', direction: 'rtl' }));
    const restored = createAppStore().getState().ui.appearance;
    expect(restored).toMatchObject({ density: 'compact', layout: 'topnav', direction: 'rtl' });
    store.dispatch(resetAppearance());
    expect(createAppStore().getState().ui.appearance).toEqual(DEFAULT_APPEARANCE);
  });

  it('mirrors appearance onto <html>', () => {
    const store = createAppStore();
    const stop = syncAppearanceToDocument(store);
    store.dispatch(
      setAppearance({
        design: 'classic',
        mode: 'dark',
        color: 'teal',
        density: 'spacious',
        container: 'boxed',
        direction: 'rtl',
      }),
    );
    const root = document.documentElement;
    expect(root.dataset).toMatchObject({
      theme: 'dark',
      design: 'classic',
      density: 'spacious',
      container: 'boxed',
    });
    expect(root.dir).toBe('rtl');
    expect(root.style.getPropertyValue('--color-primary')).toMatch(/^#/);
    stop();
  });
});

describe('ThemeCustomizer', () => {
  it('switches between the Studio and Classic designs', async () => {
    const { user, store } = renderWithProviders(<ThemeCustomizer />);
    expect(store.getState().ui.appearance.design).toBe(DEFAULT_APPEARANCE.design);
    expect(screen.getByRole('radio', { name: 'Glass' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Classic' }));
    expect(store.getState().ui.appearance.design).toBe('classic');

    await user.click(screen.getByRole('radio', { name: 'Studio' }));
    expect(store.getState().ui.appearance.design).toBe('studio');
  });

  it('changes theme, colour, density, layout, container and direction', async () => {
    const { user, store } = renderWithProviders(<ThemeCustomizer />);

    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    await user.click(screen.getByRole('radio', { name: 'Teal' }));
    await user.click(screen.getByRole('radio', { name: 'Compact' }));
    await user.click(screen.getByRole('radio', { name: 'Top Nav' }));
    await user.click(screen.getByRole('radio', { name: 'Boxed' }));
    await user.click(screen.getByRole('radio', { name: 'RTL' }));

    expect(store.getState().ui.theme).toBe('dark');
    expect(store.getState().ui.appearance).toMatchObject({
      mode: 'dark',
      color: 'teal',
      density: 'compact',
      layout: 'topnav',
      container: 'boxed',
      direction: 'rtl',
    });
  });

  it('accepts a custom hex colour and rejects invalid input', async () => {
    const { user, store } = renderWithProviders(<ThemeCustomizer />);
    await user.click(screen.getByRole('radio', { name: 'Custom' }));

    const hex = screen.getByLabelText('Hex colour');
    await user.clear(hex);
    await user.type(hex, 'nope{Enter}');
    expect(screen.getByText('Enter a hex colour like #2563eb')).toBeInTheDocument();

    await user.clear(hex);
    await user.type(hex, '#E11D48{Enter}');
    expect(store.getState().ui.appearance).toMatchObject({
      color: 'custom',
      customColor: '#e11d48',
    });
  });
});
