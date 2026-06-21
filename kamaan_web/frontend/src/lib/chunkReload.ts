/**
 * Recover from stale-deploy chunk failures.
 *
 * After a redeploy, content-hashed asset names change and the old files are
 * removed. A browser still running the previous index.html may request a chunk
 * that no longer exists; the import then rejects with a "Failed to fetch
 * dynamically imported module" / MIME-type error. The fix is simply to reload
 * once so the freshest index.html (and its matching chunk hashes) is fetched.
 *
 * A sessionStorage flag guards against reload loops in case the failure is not
 * actually a stale-deploy situation.
 */

const RELOAD_FLAG = 'kamaan:chunk-reloaded';

function looksLikeChunkError(message: string): boolean {
  return (
    /Failed to fetch dynamically imported module/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    (/module script/i.test(message) && /MIME type/i.test(message))
  );
}

function reloadOnce(): void {
  try {
    if (sessionStorage.getItem(RELOAD_FLAG)) return;
    sessionStorage.setItem(RELOAD_FLAG, '1');
  } catch {
    // sessionStorage unavailable (private mode quota, etc.) — reload anyway.
  }
  window.location.reload();
}

export function installChunkReload(): void {
  // A successful load means whatever chunks we needed resolved — clear the guard
  // so a *future* deploy can trigger its own one-time reload.
  try {
    sessionStorage.removeItem(RELOAD_FLAG);
  } catch {
    /* ignore */
  }

  window.addEventListener('error', (event) => {
    if (event?.message && looksLikeChunkError(event.message)) reloadOnce();
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const message = typeof reason === 'string' ? reason : reason?.message;
    if (message && looksLikeChunkError(message)) reloadOnce();
  });
}
