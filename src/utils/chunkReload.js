/**
 * A tab opened before a deploy (or before the dev server re-bundled its dependencies) can
 * fail to load a lazily imported page. Reloading fetches the current build. Guarded so a
 * genuinely broken chunk cannot cause a reload loop.
 */
const RELOAD_FLAG = 'hms.chunkReloadAt';
const RELOAD_WINDOW_MS = 10_000;

const CHUNK_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Outdated Optimize Dep|Loading chunk [\w-]+ failed/i;

export const isChunkLoadError = (error) =>
  CHUNK_ERROR_PATTERN.test(String(error?.message ?? error ?? ''));

/** Reload once for a stale-chunk error. Returns true when a reload was triggered. */
export const reloadOnceForChunkError = (error) => {
  if (!isChunkLoadError(error)) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_FLAG) ?? 0);
    if (Date.now() - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
};
