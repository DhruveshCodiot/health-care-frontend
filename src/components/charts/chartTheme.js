import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { selectTheme } from '@/app/slices/uiSlice';

const FALLBACK = {
  series: ['#2563eb', '#0d9488', '#f59e0b', '#e11d48', '#7c3aed', '#0284c7', '#16a34a'],
  grid: '#e2e8f0',
  text: '#64748b',
  surface: '#ffffff',
};

const readVar = (styles, name, fallback) => styles.getPropertyValue(name).trim() || fallback;

/**
 * Resolves the categorical palette and axis colours from CSS tokens so charts follow
 * light/dark theme. Series colours are assigned in FIXED order (never cycled) - pass an
 * explicit `color` per series when an entity must keep its colour across filters.
 */
export const useChartTheme = () => {
  const theme = useSelector(selectTheme);

  return useMemo(() => {
    if (typeof window === 'undefined') return FALLBACK;
    const styles = getComputedStyle(document.documentElement);
    return {
      series: FALLBACK.series.map((fallback, index) =>
        readVar(styles, `--chart-${index + 1}`, fallback),
      ),
      grid: readVar(styles, '--chart-grid', FALLBACK.grid),
      text: readVar(styles, '--color-text-muted', FALLBACK.text),
      surface: readVar(styles, '--color-surface', FALLBACK.surface),
    };
    // `theme` is the cache key: tokens change when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
};

/** Attach palette colours to series that do not define one. */
export const withSeriesColors = (series, palette) =>
  series.map((item, index) => ({ ...item, color: item.color ?? palette[index % palette.length] }));

export const axisProps = (chartTheme) => ({
  stroke: chartTheme.grid,
  tick: { fill: chartTheme.text, fontSize: 12 },
  tickLine: false,
  axisLine: false,
});
