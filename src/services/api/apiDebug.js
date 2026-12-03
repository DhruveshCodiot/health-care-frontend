/* eslint-disable no-console -- development-only API inspector (disabled in production builds) */

/**
 * Development API inspector. Real API calls are encrypted on the wire, so DevTools'
 * Network tab only shows `{ iv, ct }`. With VITE_API_DEBUG=true this module:
 *   1. prints every call (decrypted) as a collapsible console group, and
 *   2. echoes encrypted calls to the dev server (`/__api-debug/<path>`), so the readable
 *      request / response also appear in the Network tab. The echo never leaves localhost.
 * Credentials are always masked.
 */
const SENSITIVE_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'confirmPassword',
  'code',
  'recoveryCode',
  'recoveryCodes',
  'secret',
  'otpauthUri',
  'csrfToken',
  'token',
  'accessToken',
  'refreshToken',
  'clientPublicKey',
]);

const MASK = '•••••• (hidden)';

/** Deep copy with credentials masked. `error.code` (e.g. invalid_mfa_code) is not a secret. */
export const redact = (value, parentKey) => {
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SENSITIVE_KEYS.has(key) && !(parentKey === 'error' && key === 'code')
          ? MASK
          : redact(item, key),
      ]),
    );
  }
  return value;
};

const STATUS_STYLE = (status) =>
  status >= 500 || !status ? 'color:#dc2626' : status >= 400 ? 'color:#d97706' : 'color:#16a34a';

/**
 * @param {{ method: string, path: string, status: number|null, durationMs: number,
 *   request?: unknown, response?: unknown, encrypted: boolean, mocked: boolean }} call
 */
export const logApiCall = ({
  method,
  path,
  status,
  durationMs,
  request,
  response,
  encrypted,
  mocked,
}) => {
  const source = mocked ? 'mock' : encrypted ? 'api · encrypted' : 'api';
  const safeRequest = request === undefined ? undefined : redact(request);
  const safeResponse = redact(response);

  console.groupCollapsed(
    `%c${method}%c ${path} %c${status ?? 'ERR'}%c ${Math.round(durationMs)} ms · ${source}`,
    'font-weight:600',
    'font-weight:400',
    `${STATUS_STYLE(status)};font-weight:600`,
    'color:#64748b',
  );
  if (safeRequest !== undefined) console.log('Request', safeRequest);
  console.log('Response', safeResponse);
  console.groupEnd();

  // Network tab mirror for encrypted calls (mocked calls are already readable there).
  if (encrypted && typeof fetch === 'function') {
    const debugPath = path.replace(/^\/api\/v\d+/, '');
    const separator = debugPath.includes('?') ? '&' : '?';
    fetch(`/__api-debug${debugPath}${separator}method=${method}&status=${status ?? 'ERR'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        method,
        path,
        status,
        durationMs: Math.round(durationMs),
        request: safeRequest,
        response: safeResponse,
      }),
      keepalive: true,
    }).catch(() => {});
  }
};
