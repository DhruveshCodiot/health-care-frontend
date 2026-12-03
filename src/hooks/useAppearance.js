import { useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  resetAppearance,
  selectAppearance,
  selectTheme,
  setAppearance,
  setThemeMode,
} from '@/app/slices/uiSlice';
import { resolveBrandColor } from '@/app/theme';
import { resolvePrimaryBase } from '@/utils/color';

/**
 * Appearance preferences (theme mode, colour, density, layout, container, direction).
 * Persisted per device by the store's preferences listener.
 */
export const useAppearance = () => {
  const dispatch = useDispatch();
  const appearance = useSelector(selectAppearance);
  const theme = useSelector(selectTheme);

  const setMode = useCallback((mode) => dispatch(setThemeMode(mode)), [dispatch]);
  const update = useCallback((partial) => dispatch(setAppearance(partial)), [dispatch]);
  const reset = useCallback(() => dispatch(resetAppearance()), [dispatch]);

  const brandColor = resolveBrandColor(appearance);
  const contrastAdjusted = useMemo(
    () => resolvePrimaryBase(brandColor, theme).adjusted,
    [brandColor, theme],
  );

  return { appearance, theme, brandColor, contrastAdjusted, setMode, update, reset };
};
