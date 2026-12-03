import { useSyncExternalStore } from 'react';
import { DESIGNS } from '@/config/theme.config';

/*
 * Reads the active design / theme / brand colour from `<html>` (kept in sync with the
 * store by app/theme.js). Works without a Redux Provider, so shared components can adapt to
 * the design without depending on the store.
 */
const subscribe = (onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-design', 'data-theme', 'style'],
  });
  return () => observer.disconnect();
};

const readDesign = () => document.documentElement.dataset.design || DESIGNS.CLASSIC;
const readTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** `'studio' | 'glass' | 'classic'` */
export const useDesign = () => useSyncExternalStore(subscribe, readDesign, () => DESIGNS.CLASSIC);

/** Resolved colour theme actually on the page: `'light' | 'dark'`. */
export const useResolvedTheme = () => useSyncExternalStore(subscribe, readTheme, () => 'light');

const FALLBACK_PRIMARY = '#2563eb';
const readPrimary = () =>
  document.documentElement.style.getPropertyValue('--color-primary').trim() || FALLBACK_PRIMARY;

/** The brand colour currently applied to the page (`--color-primary`, set by app/theme.js). */
export const usePrimaryColor = () =>
  useSyncExternalStore(subscribe, readPrimary, () => FALLBACK_PRIMARY);
