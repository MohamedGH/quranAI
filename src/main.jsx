import "./utils/safeStorage.js";
import React from "react";
import ReactDOM from "react-dom/client";
import { lazy, Suspense, useState } from "react";
import { LoginScreen } from "./components/sync/LoginScreen.jsx";
import { getSavedSessionUser, hasPendingGoogleRedirect, shouldRestoreSavedSession } from "./utils/authManager.js";

const App = lazy(() => import("./App.jsx"));

function AppStartupFallback({ onLoggedIn, showLogin, interactiveLogin }) {
  if (showLogin) {
    return (
      <div data-testid="auth-startup-preview" aria-busy="true" style={{ position: "relative", minHeight: "100vh" }}>
        <div
          inert={!interactiveLogin}
          aria-hidden={!interactiveLogin}
          style={{ pointerEvents: interactiveLogin ? "auto" : "none", userSelect: interactiveLogin ? "auto" : "none" }}
        >
          <LoginScreen onLoggedIn={onLoggedIn} />
        </div>
        {!interactiveLogin && (
          <div role="status" aria-live="polite" style={{
            position: "fixed", top: 8, left: "50%", transform: "translateX(-50%)",
            zIndex: 10000, padding: "5px 10px", borderRadius: 8,
            border: "1px solid rgba(201,168,76,.35)", background: "rgba(12,14,20,.92)",
            color: "#6e6659", fontSize: 8, letterSpacing: 1.5, fontFamily: "'Cinzel',serif",
            whiteSpace: "nowrap",
          }}>
            VÉRIFICATION DE LA SESSION…
          </div>
        )}
      </div>
    );
  }

  return (
    <div data-testid="app-startup-loading" role="status" style={{
      minHeight: "100vh", background: "#0c0e14", color: "#a89f8c",
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: 16, fontFamily: "'Cinzel',serif",
    }}>
      <div style={{ fontSize: 40 }}>☽</div>
      <div style={{ fontSize: 10, letterSpacing: 5 }}>CHARGEMENT…</div>
    </div>
  );
}

function AppStartup() {
  const [savedSession] = useState(() => getSavedSessionUser());
  const [fallbackLoginCompleted, setFallbackLoginCompleted] = useState(false);
  const showLogin =
    (!savedSession || !shouldRestoreSavedSession(savedSession)) &&
    !hasPendingGoogleRedirect() &&
    !fallbackLoginCompleted;
  const interactiveLogin = !savedSession;
  const handleLoggedIn = () => setFallbackLoginCompleted(true);

  return (
    <Suspense fallback={
      <AppStartupFallback
        onLoggedIn={handleLoggedIn}
        showLogin={showLogin}
        interactiveLogin={interactiveLogin}
      />
    }>
      <App />
    </Suspense>
  );
}
import { BuildVersionBadge } from "./components/common/BuildVersionBadge.jsx";
import { installGoogleAuthDiagnostics } from "./utils/googleAuthDiagnostics.js";
import { installVitePreloadRecovery } from "./utils/vitePreloadRecovery.js";

// Clean up any stale service workers and old caches so updates load immediately
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  const isDevHost = window.location.hostname.includes("ais-dev") ||
                    window.location.hostname.includes("ais-pre") ||
                    window.location.hostname === "localhost" ||
                    window.location.hostname === "127.0.0.1";
  if (isDevHost) {
    navigator.serviceWorker.getRegistrations?.().then((regs) => {
      regs.forEach((r) => r.unregister().catch(() => {}));
    }).catch(() => {});
    if ("caches" in window) {
      caches.keys?.().then((keys) => {
        keys.forEach((k) => caches.delete(k).catch(() => {}));
      }).catch(() => {});
    }
  } else {
    navigator.serviceWorker.getRegistrations?.().then((regs) => {
      for (const reg of regs) {
        const scriptURL = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || "";
        if (scriptURL && !scriptURL.includes("audio-sw.js")) {
          reg.unregister().catch(() => {});
        } else {
          reg.update().catch(() => {});
        }
      }
    }).catch(() => {});
  }
}

if (typeof window !== "undefined") {
  try {
    installVitePreloadRecovery({
      target: window,
      storage: window.sessionStorage,
      reload: () => window.location.reload(),
    });
  } catch (error) {
    console.warn("[QuranAI] Dynamic-import recovery could not be installed:", error);
  }
}

installGoogleAuthDiagnostics();

ReactDOM.createRoot(document.getElementById("root")).render(
  <>
    <React.StrictMode>
      <AppStartup />
    </React.StrictMode>
    <BuildVersionBadge />
  </>
);