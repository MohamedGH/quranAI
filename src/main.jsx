// Restore the last destination before HashRouter reads the URL.
import { getStartupRouteToRestore, LAST_ROUTE_STORAGE_KEY } from "./utils/startupRoute.js";
const savedStartupRoute = (() => {
  try {
    return getStartupRouteToRestore(window.location.hash, window.localStorage.getItem(LAST_ROUTE_STORAGE_KEY));
  } catch {
    return null;
  }
})();
if (savedStartupRoute) {
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#${savedStartupRoute}`);
}

// Render a useful first frame without waiting for React, Firebase or the Quran reader bundle.
const rootElement = document.getElementById("root");

if (rootElement && !document.getElementById("quranai-startup-shell")) {
  rootElement.innerHTML = `
    <div
      id="quranai-startup-shell"
      data-testid="startup-shell"
      role="status"
      aria-live="polite"
      aria-busy="true"
      style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;background:#0c0e14;color:#e8e4d8;font-family:Georgia,serif;text-align:center;box-sizing:border-box;"
    >
      <div aria-hidden="true" style="font-size:42px;line-height:1;color:#c9a84c;">☽</div>
      <div style="font-family:Georgia,serif;font-size:12px;font-weight:700;letter-spacing:5px;color:#e8c96e;">QURANAI</div>
      <div style="width:148px;height:2px;overflow:hidden;border-radius:2px;background:#2a2f40;">
        <div style="width:45%;height:100%;border-radius:2px;background:#c9a84c;animation:quranai-startup-progress 1.2s ease-in-out infinite alternate;"></div>
      </div>
      <div style="font-family:Georgia,serif;font-size:9px;letter-spacing:2px;color:#6e6659;">CHARGEMENT DU LECTEUR…</div>
    </div>
    <style>
      @keyframes quranai-startup-progress {
        from { transform:translateX(-20%); }
        to { transform:translateX(145%); }
      }
    </style>
  `;
}

// Keep the existing service-worker cleanup policy without pulling React into the entry bundle.
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  const isDevHost = window.location.hostname.includes("ais-dev") ||
                    window.location.hostname.includes("ais-pre") ||
                    window.location.hostname === "localhost" ||
                    window.location.hostname === "127.0.0.1";
  if (isDevHost) {
    navigator.serviceWorker.getRegistrations?.().then((regs) => {
      regs.forEach((registration) => registration.unregister().catch(() => {}));
    }).catch(() => {});
    if ("caches" in window) {
      caches.keys?.().then((keys) => {
        keys.forEach((key) => caches.delete(key).catch(() => {}));
      }).catch(() => {});
    }
  } else {
    navigator.serviceWorker.getRegistrations?.().then((regs) => {
      for (const registration of regs) {
        const scriptURL = registration.active?.scriptURL || registration.installing?.scriptURL || registration.waiting?.scriptURL || "";
        if (scriptURL && !scriptURL.includes("audio-sw.js")) {
          registration.unregister().catch(() => {});
        } else {
          registration.update().catch(() => {});
        }
      }
    }).catch(() => {});
  }
}

const STARTUP_RECOVERY_KEY = "quranai:dynamic-import-recovery";
const STARTUP_RECOVERY_WINDOW_MS = 45_000;
const STALE_DYNAMIC_IMPORT_RE = /Failed to fetch dynamically imported module|Importing a module script failed|Outdated Optimize Dep|Loading chunk .* failed/i;

function tryRecoverStaleStartupImport(error) {
  const message = String(error?.message || error || "");
  if (!STALE_DYNAMIC_IMPORT_RE.test(message)) return false;
  try {
    const raw = window.sessionStorage.getItem(STARTUP_RECOVERY_KEY);
    const previous = raw ? JSON.parse(raw) : null;
    const now = Date.now();
    if (
      previous?.resource === message &&
      Number.isFinite(previous?.timestamp) &&
      now - previous.timestamp < STARTUP_RECOVERY_WINDOW_MS
    ) {
      return false;
    }
    window.sessionStorage.setItem(
      STARTUP_RECOVERY_KEY,
      JSON.stringify({ resource: message, timestamp: now }),
    );
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

async function startQuranAI() {
  if (!rootElement) throw new Error("Élément #root introuvable");

  try {
    // Start startup helpers and the main application download together to avoid a serial network waterfall.
    const recoverySetup = import("./utils/vitePreloadRecovery.js")
      .then(module => module.installVitePreloadRecovery({
        target: window,
        storage: window.sessionStorage,
        reload: () => window.location.reload(),
      }))
      .catch(error => {
        console.warn("[QuranAI] Dynamic-import recovery could not be installed:", error);
      });

    const diagnosticsSetup = import("./utils/googleAuthDiagnostics.js")
      .then(module => module.installGoogleAuthDiagnostics())
      .catch(error => {
        console.warn("[QuranAI] Google auth diagnostics could not be installed:", error);
      });

    // The full reader and its runtime dependencies now download alongside both small helpers.
    const [reactModule, reactDomModule, appModule, versionModule] = await Promise.all([
      import("react"),
      import("react-dom/client"),
      import("./App.jsx"),
      import("./components/common/BuildVersionBadge.jsx"),
    ]);
    await Promise.all([recoverySetup, diagnosticsSetup]);

    const React = reactModule.default || reactModule;
    const App = appModule.default;
    const BuildVersionBadge = versionModule.BuildVersionBadge;
    const createRoot = reactDomModule.createRoot;

    if (!React?.StrictMode || typeof createRoot !== "function" || !App) {
      throw new Error("Modules principaux de QuranAI incomplets");
    }

    createRoot(rootElement).render(
      React.createElement(
        React.StrictMode,
        null,
        React.createElement(
          React.Fragment,
          null,
          React.createElement(App),
          BuildVersionBadge ? React.createElement(BuildVersionBadge) : null,
        ),
      ),
    );
  } catch (error) {
    if (tryRecoverStaleStartupImport(error)) return;
    console.error("[QuranAI] Application startup failed:", error);
    rootElement.innerHTML = `
      <div role="alert" style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;background:#0c0e14;color:#e8e4d8;text-align:center;font-family:Georgia,serif;">
        <div style="font-size:36px;color:#c9a84c;">☽</div>
        <div style="font-size:12px;letter-spacing:3px;">QURANAI</div>
        <div style="max-width:320px;font-size:12px;color:#e05a5a;">Le lecteur n’a pas pu être chargé.</div>
        <button type="button" onclick="window.location.reload()" style="padding:10px 16px;border:1px solid #c9a84c;border-radius:8px;background:transparent;color:#e8c96e;">RECHARGER</button>
      </div>
    `;
  }
}

void startQuranAI();
