/**
 * Readable browser / OS / device type from a User-Agent string, e.g.
 * "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ... Chrome/141.0.0.0 Safari/537.36"
 *   -> { browser: 'Chrome 141', os: 'Windows', deviceType: 'desktop' }.
 * Best effort for display only; never use it for security decisions.
 */
const BROWSERS = [
  ['Edge', /Edg(?:e|A|iOS)?\/(\d+)/],
  ['Opera', /(?:OPR|Opera)\/(\d+)/],
  ['Samsung Internet', /SamsungBrowser\/(\d+)/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['Safari', /Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/],
];

const SYSTEMS = [
  ['iPadOS', /iPad/],
  ['iOS', /iPhone|iPod/],
  ['Android', /Android/],
  ['ChromeOS', /CrOS/],
  ['Windows', /Windows/],
  ['macOS', /Mac OS X|Macintosh/],
  ['Linux', /Linux/],
];

const deviceTypeOf = (ua) => {
  if (/iPad|Tablet/i.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))) return 'tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile';
  return 'desktop';
};

export const parseUserAgent = (userAgent = '') => {
  const ua = String(userAgent ?? '');
  if (!ua) return { browser: 'Unknown browser', os: 'Unknown system', deviceType: 'desktop' };

  const browserMatch = BROWSERS.map(([name, pattern]) => [name, ua.match(pattern)]).find(
    ([, match]) => match,
  );
  // Non-browser clients (curl/8.4.0, PostmanRuntime/7.39) show their own product name.
  const browser = browserMatch
    ? `${browserMatch[0]} ${browserMatch[1][1]}`
    : (ua.split(/[\s/]/)[0] ?? 'Unknown browser');
  const os = SYSTEMS.find(([, pattern]) => pattern.test(ua))?.[0] ?? 'Unknown system';

  return { browser, os, deviceType: deviceTypeOf(ua) };
};
