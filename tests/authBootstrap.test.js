import { afterEach, describe, expect, it, vi } from "vitest";
import { startFirebaseAuthBootstrap } from "../src/utils/authBootstrap.js";
import { getStartupRouteToRestore, LAST_ROUTE_STORAGE_KEY, persistCurrentRoute } from "../src/utils/startupRoute.js";
import { readFileSync } from "node:fs";

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("startup route restoration", () => {
  it("restores the saved destination before React and HashRouter are loaded", () => {
    const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
    expect(main.indexOf("getStartupRouteToRestore")).toBeLessThan(main.indexOf('rootElement.innerHTML ='));
    expect(main.indexOf("getStartupRouteToRestore")).toBeLessThan(main.indexOf('import("./App.jsx")'));
    expect(getStartupRouteToRestore("", "/quran/18/12?mode=page&page=293")).toBe("/quran/18/12?mode=page&page=293");
    expect(getStartupRouteToRestore("", "/revision/Al-Baqara?verset=255")).toBe("/revision/Al-Baqara?verset=255");
    expect(LAST_ROUTE_STORAGE_KEY).toBe("quran_last_app_route_v1");
  });

  it("restores root startup but never overrides an explicit deep link", () => {
    expect(getStartupRouteToRestore("#/", "/dashboard")).toBe("/dashboard");
    expect(getStartupRouteToRestore("#/quran/2/255", "/dashboard")).toBeNull();
    expect(getStartupRouteToRestore("#/revision", "/dashboard")).toBeNull();
  });

  it("persists the last route and query string, while rejecting unsafe routes", () => {
    const storage = { setItem: vi.fn() };
    expect(persistCurrentRoute("/quran/18/12", "?mode=page&page=293", storage)).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(LAST_ROUTE_STORAGE_KEY, "/quran/18/12?mode=page&page=293");
    expect(getStartupRouteToRestore("", "//example.com")).toBeNull();
    expect(getStartupRouteToRestore("", "https://example.com")).toBeNull();
  });

  it("does not break startup when local storage is unavailable", () => {
    expect(persistCurrentRoute("/dashboard", "", null)).toBe(false);
    expect(persistCurrentRoute("/dashboard", "", { setItem: () => { throw new Error("blocked"); } })).toBe(false);
  });
});

describe("Firebase auth bootstrap", () => {
  it("affiche un shell HTML immédiat avant de charger React et le lecteur Coran", () => {
    const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
    expect(main).toContain('data-testid="startup-shell"');
    expect(main).toContain('rootElement.innerHTML = `');
    expect(main).toContain("CHARGEMENT DU LECTEUR");
    expect(main).toContain('import("./App.jsx")');
    expect(main).toContain('import("react")');
    expect(main).toContain('import("react-dom/client")');
    expect(main).toContain("createRoot(rootElement).render(");
    expect(main).not.toContain('from "react"');
    expect(main).not.toContain('from "react-dom/client"');
    expect(main).not.toContain('from "./components/sync/LoginScreen.jsx"');
  });

  it("charge en parallèle les dépendances de démarrage et le lecteur principal", () => {
    const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
    expect(main).toContain('const recoverySetup = import("./utils/vitePreloadRecovery.js")');
    expect(main).toContain('const diagnosticsSetup = import("./utils/googleAuthDiagnostics.js")');
    expect(main).toContain('import("./App.jsx")');
    expect(main).toContain("await Promise.all([recoverySetup, diagnosticsSetup])");
  });

  it("recharge automatiquement une seule fois si un module dynamique Vite obsolète échoue au démarrage", () => {
    const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
    expect(main).toContain("function tryRecoverStaleStartupImport(error)");
    expect(main).toContain("Failed to fetch dynamically imported module");
    expect(main).toContain("Outdated Optimize Dep");
    expect(main).toContain('const STARTUP_RECOVERY_KEY = "quranai:dynamic-import-recovery"');
    expect(main).toContain("if (tryRecoverStaleStartupImport(error)) return;");
    expect(main).toContain("window.location.reload();");
  });

  it("maintient un écran de chargement unique et continu jusqu'à l'écran final", () => {
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
    const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
    expect(html).toContain('id="quranai-startup-shell"');
    expect(html).toContain('data-testid="startup-shell"');
    expect(html).toContain("background: #0c0e14");
    expect(html).toContain("@keyframes quranai-startup-progress");
    expect(main).toContain('!document.getElementById("quranai-startup-shell")');
    expect(app).toContain("function StartupLoadingScreen");
    expect(app).toContain('<StartupLoadingScreen data-testid="auth-bootstrap-loading" />');
    expect(app).not.toContain("RESTAURATION DE VOTRE SESSION…");
    expect(app).toContain("initialScreenReady");
    expect(app).toContain("setSettledSurahNum(targetSurahNum)");
    expect(app).toContain("6000");
  });

  it("ne charge pas les modes d'étude inutilisés dans le bundle App initial", () => {
    const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
    const submenu = readFileSync(new URL("../src/components/modes/Submenu.jsx", import.meta.url), "utf8");
    for (const mode of [
      "DecouverteMode",
      "LectureMode",
      "ApprentissageMode",
      "MemoriseMode",
      "RevisionEcritureMode",
      "TajweedExercice",
      "RecitationChecker",
      "InfoMode",
      "AideMemoireMode",
    ]) {
      expect(app).not.toContain(`import { ${mode} }`);
    }
    for (const mode of [
      "DecouverteMode",
      "ApprentissageMode",
      "InfoMode",
      "AideMemoireMode",
      "RevisionEcritureMode",
      "TajweedExercice",
    ]) {
      // Modes remain split into on-demand chunks and use the shared retry
      // loader so transient deployment/cache errors do not break navigation.
      const lazyImport = new RegExp(
        `const ${mode} = lazy\\(\\(\\) => loadSubmenuModuleWithRetry\\(\\(\\) => import\\("\\\./${mode}\\.jsx"\\)`
      );
      expect(submenu).toMatch(lazyImport);
    }
  });
  it("ne lance pas la résolution Google quand aucun redirect n'est en attente", () => {
    const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
    expect(app).toContain("if (!hasPendingGoogleRedirect())");
    expect(app).toContain('reason: "no-pending-google-redirect"');
    expect(app).toContain("return getInitialGoogleRedirectResult().finally(() =>");
    expect(app).toContain("clearPendingGoogleRedirect()");
    expect(app).toContain("const [savedSession] = useState(() => getSavedSessionUser())");
    expect(app).not.toContain("showEarlyLogin");
    expect(app).not.toContain("auth-login-preview");
    expect(app).toContain('data-testid="auth-bootstrap-loading"');
    const loadingGate = app.lastIndexOf("if (!authReady && user === undefined)");
    const loginGate = app.lastIndexOf("if (!user) {");
    expect(loadingGate).toBeGreaterThanOrEqual(0);
    expect(loginGate).toBeGreaterThan(loadingGate);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("subscribes to auth state before awaiting the redirect result", async () => {
    const redirect = deferred();
    const auth = { name: "auth" };
    const calls = [];
    let emitAuthState;
    const onAuthStateChanged = vi.fn((_auth, callback) => {
      calls.push("observer");
      emitAuthState = callback;
      return vi.fn();
    });
    const getRedirectResult = vi.fn(() => {
      calls.push("redirect");
      return redirect.promise;
    });
    const onReady = vi.fn();
    const onSignedOut = vi.fn();

    const stop = startFirebaseAuthBootstrap({
      auth,
      getRedirectResult,
      onAuthStateChanged,
      onReady,
      onSignedOut,
      timeoutMs: 5000,
    });

    expect(calls).toEqual(["observer", "redirect"]);
    expect(onAuthStateChanged).toHaveBeenCalledWith(auth, expect.any(Function), expect.any(Function));
    expect(onReady).not.toHaveBeenCalled();

    redirect.resolve(null);
    await Promise.resolve();
    emitAuthState(null);

    expect(onSignedOut).toHaveBeenCalledWith({ confirmed: true });
    expect(onReady).toHaveBeenCalledTimes(1);
    stop();
  });

  it("keeps the observer active after timeout and accepts a late Firebase user", async () => {
    vi.useFakeTimers();
    const authUser = { uid: "firebase-user-123", email: "user@example.com" };
    let emitAuthState;
    const onAuthenticated = vi.fn();
    const onTimeout = vi.fn();
    const onSignedOut = vi.fn();
    const onReady = vi.fn();
    const stopObserver = vi.fn();

    const stop = startFirebaseAuthBootstrap({
      auth: {},
      getRedirectResult: () => new Promise(() => {}),
      onAuthStateChanged: (_auth, callback) => {
        emitAuthState = callback;
        return stopObserver;
      },
      onAuthenticated,
      onTimeout,
      onSignedOut,
      onReady,
      timeoutMs: 12000,
    });

    await vi.advanceTimersByTimeAsync(12000);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(onSignedOut).not.toHaveBeenCalled();
    expect(onReady).toHaveBeenCalledTimes(1);

    emitAuthState(authUser);
    expect(onAuthenticated).toHaveBeenCalledWith(authUser, { source: "observer" });
    expect(onReady).toHaveBeenCalledTimes(1);

    stop();
    expect(stopObserver).toHaveBeenCalledTimes(1);
  });

  it("uses the redirect user if the initial observer callback has not seen it yet", async () => {
    const authUser = { uid: "redirect-user-456", email: "redirect@example.com" };
    const redirect = deferred();
    let emitAuthState;
    const onAuthenticated = vi.fn();
    const onReady = vi.fn();

    const stop = startFirebaseAuthBootstrap({
      auth: {},
      getRedirectResult: () => redirect.promise,
      onAuthStateChanged: (_auth, callback) => {
        emitAuthState = callback;
        return vi.fn();
      },
      onAuthenticated,
      onReady,
      timeoutMs: 5000,
    });

    redirect.resolve({ user: authUser });
    await Promise.resolve();
    await Promise.resolve();

    expect(onAuthenticated).toHaveBeenCalledWith(authUser, { source: "redirect" });
    expect(onReady).toHaveBeenCalledTimes(1);

    emitAuthState(null);
    expect(onAuthenticated).toHaveBeenLastCalledWith(authUser, { source: "observer" });
    stop();
  });

  it("does not let a rejected redirect result suppress the auth observer", async () => {
    const error = new Error("redirect resolver unavailable");
    let emitAuthState;
    const onRedirectError = vi.fn();
    const onAuthenticated = vi.fn();
    const authUser = { uid: "restored-user" };

    const stop = startFirebaseAuthBootstrap({
      auth: {},
      getRedirectResult: () => Promise.reject(error),
      onAuthStateChanged: (_auth, callback) => {
        emitAuthState = callback;
        return vi.fn();
      },
      onRedirectError,
      onAuthenticated,
      timeoutMs: 5000,
    });

    await Promise.resolve();
    await Promise.resolve();
    expect(onRedirectError).toHaveBeenCalledWith(error);

    emitAuthState(authUser);
    expect(onAuthenticated).toHaveBeenCalledWith(authUser, { source: "observer" });
    stop();
  });

  it("ignores callbacks after the bootstrap has been disposed", async () => {
    let emitAuthState;
    const onAuthenticated = vi.fn();
    const stopObserver = vi.fn();

    const stop = startFirebaseAuthBootstrap({
      auth: {},
      getRedirectResult: () => new Promise(() => {}),
      onAuthStateChanged: (_auth, callback) => {
        emitAuthState = callback;
        return stopObserver;
      },
      onAuthenticated,
      timeoutMs: 5000,
    });

    stop();
    emitAuthState({ uid: "must-not-be-used" });

    expect(onAuthenticated).not.toHaveBeenCalled();
    expect(stopObserver).toHaveBeenCalledTimes(1);
  });
});
