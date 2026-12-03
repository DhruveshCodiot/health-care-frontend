import { matchRequestUrl } from 'msw';

/**
 * `(method, url) => boolean` - true when one of `handlers` will answer the request.
 * The API client uses it to send mocked requests in plain JSON with the mock user, and
 * everything else (real backend endpoints) encrypted with the session cookie.
 */
export const createMockMatcher = (handlers) => (method, url) => {
  const origin = globalThis.location?.origin ?? 'http://localhost';
  const absolute = new URL(url, origin);
  return handlers.some(({ info }) => {
    if (!info?.path) return false;
    const handlerMethod = String(info.method).toUpperCase();
    if (handlerMethod !== 'ALL' && handlerMethod !== method.toUpperCase()) return false;
    return matchRequestUrl(absolute, info.path, origin).matches;
  });
};
