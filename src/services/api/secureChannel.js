/**
 * API payload encryption (secure channel).
 *
 *   1. POST /secure-channel { clientPublicKey }  -> { keyId, serverPublicKey, salt, expiresAt }
 *   2. ECDH P-256 shared secret -> HKDF-SHA256 (salt, info "flowehr-payload-v1") -> AES-256-GCM key
 *   3. Request body  = seal(JSON{ ts, nonce, body }), AAD "req|keyId|METHOD|path"
 *      Response body = unseal(...),                    AAD "res|keyId|METHOD|path|status"
 *   Wire format for both: { iv, ct } (base64url). Header: X-Encryption-Key-Id.
 *
 * Keys live in memory only (non-extractable CryptoKey). Uses the browser's Web Crypto API.
 */
/** HKDF info label defined by the server's protocol - must match exactly. */
const INFO = 'flowehr-payload-v1';
/** Re-open the channel this long before the server-side expiry. */
const EXPIRY_MARGIN_MS = 60 * 1000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

export const toBase64Url = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const fromBase64Url = (text) => {
  let base64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const randomBase64Url = (length) =>
  toBase64Url(globalThis.crypto.getRandomValues(new Uint8Array(length)));

/** Additional authenticated data binding a payload to its request. */
export const requestAad = (keyId, method, path) => `req|${keyId}|${method.toUpperCase()}|${path}`;
export const responseAad = (keyId, method, path, status) =>
  `res|${keyId}|${method.toUpperCase()}|${path}|${status}`;

/** Derive the AES-GCM key from our ECDH private key and the server's public key. */
export const deriveChannelKey = async (privateKey, serverPublicKey, salt) => {
  const serverKey = await subtle().importKey(
    'raw',
    fromBase64Url(serverPublicKey),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const secret = await subtle().deriveBits({ name: 'ECDH', public: serverKey }, privateKey, 256);
  const hkdf = await subtle().importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: fromBase64Url(salt), info: encoder.encode(INFO) },
    hkdf,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
};

export const seal = async (key, plaintext, aad) => {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await subtle().encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(aad) },
    key,
    encoder.encode(plaintext),
  );
  return { iv: toBase64Url(iv), ct: toBase64Url(ct) };
};

export const unseal = async (key, sealed, aad) => {
  const plain = await subtle().decrypt(
    { name: 'AES-GCM', iv: fromBase64Url(sealed.iv), additionalData: encoder.encode(aad) },
    key,
    fromBase64Url(sealed.ct),
  );
  return decoder.decode(plain);
};

/** Request envelope: timestamp + nonce protect against replay. */
export const sealRequestBody = (channel, method, path, body) =>
  seal(
    channel.key,
    JSON.stringify({ ts: Date.now(), nonce: randomBase64Url(16), body }),
    requestAad(channel.keyId, method, path),
  );

/** Decrypt a response; returns the inner `body` (the usual `{ data, message }` / `{ error }`). */
export const unsealResponseBody = async (channel, method, path, status, sealed) =>
  JSON.parse(await unseal(channel.key, sealed, responseAad(channel.keyId, method, path, status)))
    .body;

/**
 * Owns the current channel. `open` is injected so the HTTP call stays in the API client.
 * @param {(clientPublicKey: string) => Promise<{ keyId, serverPublicKey, salt, expiresAt }>} open
 */
export const createChannelManager = (open) => {
  let channel = null;
  let pending = null;

  const establish = async () => {
    const pair = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, [
      'deriveBits',
    ]);
    const clientPublicKey = toBase64Url(await subtle().exportKey('raw', pair.publicKey));
    const view = await open(clientPublicKey);
    const key = await deriveChannelKey(pair.privateKey, view.serverPublicKey, view.salt);
    channel = { keyId: view.keyId, key, expiresAt: new Date(view.expiresAt).getTime() };
    return channel;
  };

  return {
    /** Current channel, opening (once, even under concurrent calls) when missing or expiring. */
    async get() {
      if (channel && channel.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return channel;
      pending ??= establish().finally(() => {
        pending = null;
      });
      return pending;
    },
    reset() {
      channel = null;
    },
  };
};
