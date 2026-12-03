import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { createApiClient } from '../apiClient';
import {
  deriveChannelKey,
  fromBase64Url,
  requestAad,
  responseAad,
  seal,
  toBase64Url,
  unseal,
} from '../api/secureChannel';

const BASE = 'http://api.test/api/v1';
const json = (body, status = 200, headers) => HttpResponse.json(body, { status, headers });

describe('secure channel primitives', () => {
  it('round-trips with keys derived on both sides and rejects a mismatched AAD', async () => {
    const { subtle } = globalThis.crypto;
    const salt = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
    const client = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, [
      'deriveBits',
    ]);
    const serverPair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, [
      'deriveBits',
    ]);
    const clientKey = await deriveChannelKey(
      client.privateKey,
      toBase64Url(await subtle.exportKey('raw', serverPair.publicKey)),
      salt,
    );
    const serverKey = await deriveChannelKey(
      serverPair.privateKey,
      toBase64Url(await subtle.exportKey('raw', client.publicKey)),
      salt,
    );

    const aad = requestAad('kid', 'post', '/api/v1/auth/login');
    expect(aad).toBe('req|kid|POST|/api/v1/auth/login');
    const sealed = await seal(clientKey, '{"hello":"world"}', aad);
    expect(await unseal(serverKey, sealed, aad)).toBe('{"hello":"world"}');
    await expect(
      unseal(serverKey, sealed, requestAad('kid', 'POST', '/api/v1/other')),
    ).rejects.toThrow();
  });
});

describe('createApiClient', () => {
  it('sends cookies-only requests, keeps the newest CSRF token and sends it on writes', async () => {
    const seen = [];
    server.use(
      http.get(`${BASE}/auth/session`, ({ request }) => {
        seen.push(['GET', request.headers.get('X-CSRF-Token')]);
        return json({ data: { state: 'active', csrfToken: 'csrf-1' }, message: 'ok' });
      }),
      http.post(`${BASE}/things`, async ({ request }) => {
        seen.push([
          'POST',
          request.headers.get('X-CSRF-Token'),
          request.headers.get('Content-Type'),
        ]);
        return json({ data: { done: true, csrfToken: 'csrf-2' }, message: 'ok' });
      }),
      http.delete(`${BASE}/things/1`, ({ request }) => {
        seen.push(['DELETE', request.headers.get('X-CSRF-Token')]);
        return json({ data: null, message: 'ok' });
      }),
    );
    const client = createApiClient({ baseURL: BASE, encryption: 'off' });

    await client.get('/auth/session');
    await expect(client.post('/things', { a: 1 })).resolves.toEqual({
      data: { done: true, csrfToken: 'csrf-2' },
      message: 'ok',
    });
    await client.delete('/things/1');

    expect(seen).toEqual([
      ['GET', null],
      ['POST', 'csrf-1', 'application/json'],
      ['DELETE', 'csrf-2'],
    ]);
  });

  it('refreshes the CSRF token once on csrf_failed and retries', async () => {
    let attempts = 0;
    server.use(
      http.get(`${BASE}/auth/session`, () => json({ data: { csrfToken: 'fresh' }, message: 'ok' })),
      http.post(`${BASE}/things`, ({ request }) => {
        attempts += 1;
        if (request.headers.get('X-CSRF-Token') !== 'fresh') {
          return json(
            { error: { code: 'csrf_failed', message: 'CSRF', correlationId: 'c1' } },
            403,
          );
        }
        return json({ data: 'ok', message: 'ok' });
      }),
    );
    const client = createApiClient({ baseURL: BASE, encryption: 'off' });
    await expect(client.post('/things', {})).resolves.toMatchObject({ data: 'ok' });
    expect(attempts).toBe(2);
  });

  it('reports a signed-out session centrally and maps errors', async () => {
    server.use(
      http.get(`${BASE}/members`, () =>
        json(
          {
            error: {
              code: 'session_expired',
              message: 'Your session timed out',
              correlationId: 'abc',
            },
          },
          401,
        ),
      ),
      http.get(`${BASE}/boom`, () =>
        json(
          { error: { code: 'internal_error', message: 'stack trace', correlationId: 'ref-9' } },
          500,
        ),
      ),
      http.post(`${BASE}/bad`, () =>
        json(
          {
            error: {
              code: 'validation_failed',
              message: 'Validation failed',
              details: ['email must be an email'],
            },
          },
          400,
        ),
      ),
    );
    const onSignedOut = vi.fn();
    const client = createApiClient({ baseURL: BASE, encryption: 'off' });
    client.configure({ onSignedOut });

    await expect(client.get('/members')).rejects.toMatchObject({
      status: 401,
      code: 'session_expired',
      correlationId: 'abc',
    });
    expect(onSignedOut).toHaveBeenCalledWith('session_expired');

    const serverError = await client.get('/boom').catch((error) => error);
    expect(serverError.message).toMatch(/Something went wrong.*ref-9/);
    expect(serverError.message).not.toMatch(/stack/);

    await expect(client.post('/bad', {})).rejects.toMatchObject({
      code: 'validation_failed',
      fieldErrors: { email: 'email must be an email' },
    });
  });

  it('encrypts requests and decrypts responses over the secure channel', async () => {
    const { subtle } = globalThis.crypto;
    const serverPair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, [
      'deriveBits',
    ]);
    const salt = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
    let serverKey;
    let received;

    server.use(
      http.post(`${BASE}/secure-channel`, async ({ request }) => {
        const { clientPublicKey } = await request.json();
        serverKey = await deriveChannelKey(serverPair.privateKey, clientPublicKey, salt);
        return json({
          data: {
            keyId: 'key-1',
            serverPublicKey: toBase64Url(await subtle.exportKey('raw', serverPair.publicKey)),
            salt,
            algorithm: 'ECDH-P256 + HKDF-SHA256 + AES-256-GCM',
            expiresAt: new Date(Date.now() + 3600_000).toISOString(),
          },
          message: 'ok',
        });
      }),
      http.post(`${BASE}/auth/login`, async ({ request }) => {
        const path = new URL(request.url).pathname;
        expect(request.headers.get('X-Encryption-Key-Id')).toBe('key-1');
        const sealed = await request.json();
        received = JSON.parse(
          await unseal(serverKey, sealed, requestAad('key-1', 'POST', path)),
        ).body;
        const reply = await seal(
          serverKey,
          JSON.stringify({
            body: { data: { state: 'mfa_pending', csrfToken: 't' }, message: 'ok' },
          }),
          responseAad('key-1', 'POST', path, 200),
        );
        return json(reply, 200, { 'X-Encrypted': '1' });
      }),
    );

    const client = createApiClient({ baseURL: BASE, encryption: 'required' });
    const response = await client.post('/auth/login', { email: 'a@b.test', password: 'pw' });

    expect(received).toEqual({ email: 'a@b.test', password: 'pw' });
    expect(response).toEqual({ data: { state: 'mfa_pending', csrfToken: 't' }, message: 'ok' });
    expect(client.hasCsrfToken()).toBe(true);
    expect(fromBase64Url(toBase64Url(new Uint8Array([1, 2, 255])))).toEqual(
      new Uint8Array([1, 2, 255]),
    );
  });
});
