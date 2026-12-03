/**
 * Safe wrappers around Web Storage. Storage can throw (private mode, quota, disabled
 * cookies), so every access is guarded and JSON-parsed.
 */
const getStore = (type) => {
  try {
    return type === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
};

export const readStorage = (key, fallback = null, type = 'local') => {
  const store = getStore(type);
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

export const writeStorage = (key, value, type = 'local') => {
  const store = getStore(type);
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded or storage disabled - non-critical */
  }
};

export const removeStorage = (key, type = 'local') => {
  const store = getStore(type);
  try {
    store?.removeItem(key);
  } catch {
    /* ignore */
  }
};
