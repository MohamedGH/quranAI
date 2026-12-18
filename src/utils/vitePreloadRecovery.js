const RETRY_STORAGE_KEY = "quranai:dynamic-import-recovery";
const RETRY_WINDOW_MS = 45_000;

/**
 * Recover from stale Vite chunks after a deployment.
 *
 * A tab that remains open across deployments may request a hashed chunk that
 * has already been replaced. Reload once to obtain the current index.html;
 * if the same chunk still fails immediately afterwards, stop retrying and let
 * the application's error boundary report the real failure.
 */
export function installVitePreloadRecovery({
  target,
  storage,
  reload,
  now = () => Date.now(),
  logger = console,
} = {}) {
  if (
    !target ||
    typeof target.addEventListener !== "function" ||
    typeof target.removeEventListener !== "function" ||
    !storage ||
    typeof storage.getItem !== "function" ||
    typeof storage.setItem !== "function" ||
    typeof reload !== "function"
  ) {
    return () => {};
  }

  const handlePreloadError = (event) => {
    event?.preventDefault?.();

    const cause = event?.payload;
    const resource = String(
      cause?.url || cause?.message || cause || "unknown dynamic module"
    );
    const timestamp = now();

    let previousAttempt = null;
    try {
      previousAttempt = JSON.parse(storage.getItem(RETRY_STORAGE_KEY) || "null");
    } catch (error) {
      logger.warn?.("[QuranAI] Could not read the chunk-recovery guard:", error);
    }

    const repeatedFailure =
      previousAttempt?.resource === resource &&
      Number.isFinite(previousAttempt?.timestamp) &&
      timestamp - previousAttempt.timestamp < RETRY_WINDOW_MS;

    if (repeatedFailure) {
      logger.error?.(
        "[QuranAI] A dynamic module still fails after one refresh; automatic reload stopped.",
        cause
      );
      return;
    }

    try {
      storage.setItem(
        RETRY_STORAGE_KEY,
        JSON.stringify({ resource, timestamp })
      );
    } catch (error) {
      logger.error?.(
        "[QuranAI] Cannot persist the chunk-recovery guard; automatic reload skipped to avoid a loop.",
        error
      );
      return;
    }

    logger.warn?.(
      "[QuranAI] An outdated dynamic module was detected. Refreshing the application once.",
      resource
    );
    reload();
  };

  target.addEventListener("vite:preloadError", handlePreloadError);
  return () => target.removeEventListener("vite:preloadError", handlePreloadError);
}
