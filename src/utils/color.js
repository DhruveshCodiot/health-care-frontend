import { THEME_SURFACES } from '@/config/theme.config';

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export const isValidHex = (value) => typeof value === 'string' && HEX_PATTERN.test(value.trim());

/** `#ABC` / `abc` / `#aabbcc` -> `#aabbcc` (null when invalid). */
export const normalizeHex = (value) => {
  if (!isValidHex(value)) return null;
  let hex = value.trim().replace('#', '').toLowerCase();
  if (hex.length === 3) hex = [...hex].map((char) => char + char).join('');
  return `#${hex}`;
};

export const hexToRgb = (hex) => {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  const int = parseInt(normalized.slice(1), 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
};

export const rgbToHex = ({ r, g, b }) =>
  `#${[r, g, b]
    .map((channel) =>
      Math.round(Math.min(255, Math.max(0, channel)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** Blend `base` toward `target` by `amount` (0-1). */
export const mix = (base, target, amount) => {
  const a = hexToRgb(base);
  const b = hexToRgb(target);
  return rgbToHex({
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  });
};

export const toRgba = (hex, alpha) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const channelLuminance = (channel) => {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance. */
export const luminance = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
};

/** WCAG contrast ratio between two colours (1-21). */
export const contrastRatio = (first, second) => {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

/**
 * Nudge `hex` darker (on light surfaces) or lighter (on dark surfaces) until it reaches
 * `minRatio` against `surface`. Keeps user-picked brand colours readable as text and borders.
 */
export const ensureContrast = (hex, surface, minRatio = 4.5) => {
  const target = luminance(surface) > 0.5 ? '#000000' : '#ffffff';
  let color = normalizeHex(hex);
  for (let step = 0; step < 20 && contrastRatio(color, surface) < minRatio; step += 1) {
    color = mix(color, target, 0.08);
  }
  return color;
};

/** Text colour (white or near-black) with the better contrast on `background`. */
export const readableTextOn = (background) =>
  contrastRatio('#ffffff', background) >= contrastRatio('#0f172a', background)
    ? '#ffffff'
    : '#0f172a';

/**
 * The primary colour actually used for a theme: dark mode lifts the brand colour slightly,
 * then both modes are adjusted until text in that colour reaches 4.5:1 on the surface.
 * @returns {{ base: string, adjusted: boolean }}
 */
export const resolvePrimaryBase = (hex, theme) => {
  const surface = THEME_SURFACES[theme] ?? THEME_SURFACES.light;
  const source = normalizeHex(hex) ?? '#2563eb';
  const start = theme === 'dark' ? mix(source, '#ffffff', 0.12) : source;
  const base = ensureContrast(start, surface);
  return { base, adjusted: base !== start };
};

/**
 * Primary-colour CSS tokens for a theme, derived from one brand colour.
 * @param {string} hex brand colour
 * @param {'light'|'dark'} theme
 */
export const buildPrimaryTokens = (hex, theme) => {
  const { base } = resolvePrimaryBase(hex, theme);
  const dark = theme === 'dark';
  return {
    '--color-primary': base,
    '--color-primary-hover': dark ? mix(base, '#ffffff', 0.15) : mix(base, '#000000', 0.12),
    '--color-primary-soft': dark ? toRgba(base, 0.16) : mix(base, '#ffffff', 0.9),
    '--color-primary-contrast': readableTextOn(base),
    '--color-focus': toRgba(base, 0.35),
  };
};

/** `'#2563eb'` -> `'221 83 53'` (hue, saturation %, lightness %), the format BorderGlow expects. */
export const hexToHslTriplet = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  let hue = 0;
  let saturation = 0;
  if (max !== min) {
    const delta = max - min;
    saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0);
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
  }
  return `${Math.round(hue)} ${Math.round(saturation * 100)} ${Math.round(lightness * 100)}`;
};
