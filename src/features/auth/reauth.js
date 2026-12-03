/**
 * Step-up re-authentication. Sensitive API calls answer `403 reauthentication_required`
 * unless the user re-entered their password + authenticator code in the last 15 minutes.
 *
 * The API client calls `requestReauthentication()`; the <ReauthDialog> (mounted once) asks
 * the user and settles the promise: `true` once POST /auth/reauthenticate succeeded (the
 * client then replays the original request), `false` when the user cancelled.
 * Concurrent requests share one prompt.
 */
let pending = null;
const listeners = new Set();

const emit = () => listeners.forEach((listener) => listener(Boolean(pending)));

/** Ask the user to confirm their identity. Resolves `true` (confirmed) or `false` (cancelled). */
export const requestReauthentication = () => {
  if (!pending) {
    let resolve;
    const promise = new Promise((settle) => {
      resolve = settle;
    });
    pending = { promise, resolve };
    emit();
  }
  return pending.promise;
};

/** Settle the open prompt (called by the dialog). */
export const settleReauthentication = (confirmed) => {
  if (!pending) return;
  const { resolve } = pending;
  pending = null;
  emit();
  resolve(Boolean(confirmed));
};

/** `listener(isOpen)`; returns an unsubscribe function. */
export const subscribeReauthentication = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const isReauthenticationPending = () => Boolean(pending);
