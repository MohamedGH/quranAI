export const AUTH_BOOTSTRAP_TIMEOUT_MS = 12000;

/**
 * Starts the Firebase auth observer before consuming the redirect result.
 *
 * Firebase deliberately delays the observer's initial callback until redirect
 * handling has settled. Registering first means the observer remains installed
 * when the UI timeout is reached, so a late Firebase result can still restore
 * the authenticated session without requiring another page reload.
 */
export const startFirebaseAuthBootstrap = ({
  auth,
  getRedirectResult,
  onAuthStateChanged,
  onAuthenticated,
  onSignedOut,
  onRedirectError,
  onAuthError,
  onTimeout,
  onReady,
  timeoutMs = AUTH_BOOTSTRAP_TIMEOUT_MS,
}) => {
  let active = true;
  let ready = false;
  let firstAuthEvent = true;
  let redirectUser = null;
  let unsubscribe = () => {};

  const notify = (callback, ...args) => {
    if (!active || typeof callback !== "function") return;
    try {
      callback(...args);
    } catch (error) {
      console.error("[QuranAI] Auth bootstrap callback failed:", error);
    }
  };

  const markReady = () => {
    if (!active || ready) return;
    ready = true;
    clearTimeout(timeoutId);
    notify(onReady);
  };

  const handleListenerError = (error) => {
    if (!active) return;
    notify(onAuthError, error, "listener");
    // A listener setup error is not proof that the cached Firebase session is
    // invalid. Let the UI fall back without deleting that saved identity.
    notify(onSignedOut, { confirmed: false, error });
    markReady();
  };

  const normalizedTimeout = Number.isFinite(timeoutMs)
    ? Math.max(0, timeoutMs)
    : AUTH_BOOTSTRAP_TIMEOUT_MS;

  const timeoutId = setTimeout(() => {
    if (!active || ready) return;
    notify(onTimeout);
    // Keep the observer and redirect promise alive after revealing the app.
    markReady();
  }, normalizedTimeout);

  // Subscribe first. The Firebase SDK coordinates the initial callback with
  // its redirect resolver; do not make listener registration depend on a
  // separate await that can leave the app with no active observer.
  try {
    const stop = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        if (!active) return;

        const isInitialEvent = firstAuthEvent;
        firstAuthEvent = false;
        const resolvedUser = firebaseUser || (isInitialEvent ? redirectUser : null);
        redirectUser = null;

        if (resolvedUser) {
          notify(onAuthenticated, resolvedUser, { source: "observer" });
        } else {
          notify(onSignedOut, { confirmed: true });
        }
        markReady();
      },
      handleListenerError
    );

    if (typeof stop === "function") unsubscribe = stop;
  } catch (error) {
    handleListenerError(error);
  }

  // Consume the one-time OAuth result independently. A pending/rejected
  // redirect promise must never prevent the auth observer from being installed.
  let redirectPromise;
  try {
    redirectPromise = Promise.resolve(getRedirectResult(auth));
  } catch (error) {
    redirectPromise = Promise.reject(error);
  }

  redirectPromise
    .then((result) => {
      if (!active || !result?.user) return;
      redirectUser = result.user;
      notify(onAuthenticated, result.user, { source: "redirect" });
      markReady();
    })
    .catch((error) => {
      notify(onRedirectError, error);
      // The observer may still restore an existing Firebase session. If it
      // does not, the bounded timeout exposes the login screen safely.
    });

  return () => {
    if (!active) return;
    active = false;
    clearTimeout(timeoutId);
    try {
      unsubscribe();
    } catch (error) {
      console.warn("[QuranAI] Could not unsubscribe from Firebase auth state:", error);
    }
  };
};
