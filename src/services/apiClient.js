import axios from 'axios';
import { API_CONFIG } from '@/config/api.config';
import { ENV } from '@/config/env';
import { fromErrorResponse, normalizeError } from '@/utils/error';
import {
  API_ERRORS,
  MFA_ROUTING_CODES,
  SESSION_ENDING_CODES,
  isChannelError,
} from './api/apiErrors';
import { logApiCall } from './api/apiDebug';
import { createChannelManager, sealRequestBody, unsealResponseBody } from './api/secureChannel';
import { mockDomainSession } from './mockDomainSession';

/**
 * The project's single API client (axios). Feature services call it; components never do.
 *
 * - Session: an HttpOnly cookie, so every request is sent with credentials and nothing
 *   auth-related is ever written to browser storage.
 * - CSRF: the token from login / MFA / GET /auth/session is kept in memory and sent as
 *   X-CSRF-Token on every POST / PATCH / PUT / DELETE.
 * - Encryption (`encryption: 'required'`): request bodies are sealed over the secure
 *   channel and encrypted responses are opened (see ./api/secureChannel.js).
 * - Errors become an AppError `{ status, code, message, fieldErrors, correlationId }`.
 *   401 session_expired / unauthenticated -> `onSignedOut`; mfa_required /
 *   mfa_enrollment_required -> `onMfaRequired`; csrf_failed -> refresh token, retry once;
 *   403 reauthentication_required -> `onReauthRequired()` (asks the user), retry once confirmed.
 *
 * Endpoints the backend does not provide yet are answered by the mock API (MSW). Those
 * requests skip encryption and carry the mock user (see `setMockMatcher`).
 *
 * Resolves to the response body: `{ data, message, meta? }`.
 */
export const createApiClient = ({
  baseURL,
  encryption = 'required',
  timeout = 30000,
  debug = false,
}) => {
  const client = axios.create({
    baseURL,
    timeout,
    withCredentials: true,
    headers: { Accept: 'application/json' },
  });
  const encrypted = encryption === 'required';
  let csrfToken = null;
  let handlers = {};
  let isMocked = () => false;

  const channels = createChannelManager(async (clientPublicKey) => {
    const response = await axios.post(
      `${baseURL}/secure-channel`,
      { clientPublicKey },
      { withCredentials: true, timeout, headers: { 'Content-Type': 'application/json' } },
    );
    return response.data.data;
  });

  /** Path + query exactly as the server sees it (part of the encryption AAD). */
  const wirePathOf = (config) => {
    const url = new URL(client.getUri(config), globalThis.location?.origin ?? 'http://localhost');
    return url.pathname + url.search;
  };

  client.interceptors.request.use(async (config) => {
    const method = (config.method ?? 'get').toUpperCase();
    const mocked = isMocked(method, client.getUri(config));
    config._mocked = mocked;
    config._startedAt = config._startedAt ?? performance.now();
    config._plainData = config._plainData ?? config.data;

    if (mocked) {
      const token = mockDomainSession.getToken();
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } else if (encrypted) {
      const channel = await channels.get();
      config._channel = channel;
      config._wirePath = wirePathOf(config);
      config.headers['X-Encryption-Key-Id'] = channel.keyId;
      if (config._plainData !== undefined) {
        config.data = await sealRequestBody(channel, method, config._wirePath, config._plainData);
      }
    }
    if (config.data !== undefined) config.headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && csrfToken) config.headers['X-CSRF-Token'] = csrfToken;
    return config;
  });

  const openBody = async (response) => {
    const { config } = response;
    if (config?._channel && response.headers['x-encrypted'] === '1' && response.data?.iv) {
      const method = config.method.toUpperCase();
      return unsealResponseBody(
        config._channel,
        method,
        config._wirePath,
        response.status,
        response.data,
      );
    }
    return response.data;
  };

  const rememberCsrf = (body) => {
    if (typeof body?.data?.csrfToken === 'string') csrfToken = body.data.csrfToken;
  };

  /** Dev inspector: the decrypted request/response, logged to the console (+ Network mirror). */
  const debugLog = (config, status, body) => {
    if (!debug || !config) return;
    logApiCall({
      method: (config.method ?? 'get').toUpperCase(),
      path:
        config._wirePath ??
        new URL(client.getUri(config), globalThis.location?.origin ?? 'http://localhost').pathname,
      status,
      durationMs: performance.now() - (config._startedAt ?? performance.now()),
      request: config._plainData,
      response: body,
      encrypted: Boolean(config._channel),
      mocked: Boolean(config._mocked),
    });
  };

  /** Re-send a request with its original (unsealed) body. */
  const retry = (config, flag) =>
    client.request({ ...config, data: config._plainData, [flag]: true, _channel: undefined });

  client.interceptors.response.use(
    async (response) => {
      const body = await openBody(response);
      rememberCsrf(body);
      debugLog(response.config, response.status, body);
      return body;
    },
    async (rawError) => {
      const { config, response } = rawError;
      if (!response) {
        debugLog(config, null, { error: rawError.message });
        return Promise.reject(normalizeError(rawError));
      }

      const body = await openBody(response).catch(() => response.data);
      rememberCsrf(body);
      debugLog(config, response.status, body);
      const error = fromErrorResponse({
        status: response.status,
        body,
        requestId: response.headers['x-request-id'],
      });

      if (config?._channel && isChannelError(error.code) && !config._channelRetried) {
        channels.reset();
        return retry(config, '_channelRetried');
      }
      if (error.code === API_ERRORS.CSRF_FAILED && !config?._csrfRetried) {
        await client.get('/auth/session');
        return retry(config, '_csrfRetried');
      }
      if (
        error.code === API_ERRORS.REAUTHENTICATION_REQUIRED &&
        handlers.onReauthRequired &&
        !config?._reauthRetried
      ) {
        const confirmed = await handlers.onReauthRequired();
        if (confirmed) return retry(config, '_reauthRetried');
      }
      if (error.status === 401 && SESSION_ENDING_CODES.includes(error.code)) {
        csrfToken = null;
        handlers.onSignedOut?.(error.code);
      } else if (MFA_ROUTING_CODES.includes(error.code)) {
        handlers.onMfaRequired?.(error.code);
      }
      return Promise.reject(error);
    },
  );

  return Object.assign(client, {
    /** App-level callbacks (wired once in main.jsx). */
    configure(nextHandlers) {
      handlers = nextHandlers;
    },
    /** `(method, absoluteUrl) => boolean`: requests the mock API answers (set when mocks start). */
    setMockMatcher(matcher) {
      isMocked = matcher ?? (() => false);
    },
    /** Forget in-memory credentials (after sign-out). */
    reset() {
      csrfToken = null;
      channels.reset();
    },
    hasCsrfToken: () => Boolean(csrfToken),
  });
};

const apiClient = createApiClient({
  baseURL: API_CONFIG.baseURL,
  encryption: ENV.apiEncryption,
  timeout: API_CONFIG.timeout,
  debug: ENV.apiDebug,
});

export default apiClient;
