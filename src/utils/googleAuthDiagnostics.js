import { BUILD_INFO } from "./buildInfo.js";

const LOG_PREFIX = "[QuranAI][GAPI]";
const TRACKED_HOSTS = [
  "apis.google.com",
  "accounts.google.com",
  "www.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "gstatic.com",
  "firebaseapp.com",
  "web.app",
];

let installedCleanup = null;

const isTrackedHost = (hostname) => {
  const host = String(hostname || "").toLowerCase();
  return TRACKED_HOSTS.some((tracked) => host === tracked || host.endsWith(`.${tracked}`));
};

const safeUrlInfo = (rawUrl) => {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(String(rawUrl), window.location.href);
    if (!isTrackedHost(parsed.hostname)) return null;
    // Query strings are intentionally omitted: they may contain identifiers or tokens.
    return { host: parsed.host, path: parsed.pathname };
  } catch {
    return { value: "unparseable-url" };
  }
};

const safeKeys = (value) => {
  try {
    return value && typeof value === "object" ? Object.keys(value).slice(0, 20) : [];
  } catch {
    return [];
  }
};

export function getGoogleAuthSnapshot() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { environment: "non-browser" };
  }

  let gapi;
  let iframes;
  let loadType = "unavailable";
  let getContextType = "unavailable";

  try {
    gapi = window.gapi;
    loadType = typeof gapi?.load;
    iframes = gapi?.iframes;
    getContextType = typeof iframes?.getContext;
  } catch (error) {
    return {
      page: `${window.location.origin}${window.location.pathname}`,
      inspectionError: error?.message || String(error),
    };
  }

  let resources = [];
  try {
    resources = performance.getEntriesByType("resource")
      .map((entry) => {
        const url = safeUrlInfo(entry.name);
        if (!url) return null;
        return {
          ...url,
          initiatorType: entry.initiatorType,
          durationMs: Math.round(entry.duration),
          responseStatus: entry.responseStatus || undefined,
          transferSize: entry.transferSize || undefined,
        };
      })
      .filter(Boolean)
      .slice(-12);
  } catch {
    // Resource Timing may be restricted by the browser.
  }

  const scripts = Array.from(document.scripts)
    .map((script) => safeUrlInfo(script.src))
    .filter(Boolean)
    .slice(-12);

  return {
    page: `${window.location.origin}${window.location.pathname}`,
    readyState: document.readyState,
    gapi: {
      present: Boolean(gapi),
      load: loadType,
      keys: safeKeys(gapi),
    },
    iframes: {
      present: Boolean(iframes),
      getContext: getContextType,
      keys: safeKeys(iframes),
    },
    googleScripts: scripts,
    googleResources: resources,
  };
}

export function getGoogleAuthErrorDetails(error) {
  if (!error) return { message: "Unknown error" };
  return {
    name: error.name || "Error",
    code: error.code || undefined,
    message: error.message || String(error),
    customDataCode: error.customData?.code || undefined,
  };
}

export function logGoogleAuthDiagnostic(event, details = {}) {
  try {
    const payload = {
      event,
      at: new Date().toISOString(),
      build: BUILD_INFO,
      ...details,
      snapshot: getGoogleAuthSnapshot(),
    };
    // Emit one copyable JSON line instead of a collapsed DevTools "Object".
    const line = `${LOG_PREFIX} ${JSON.stringify(payload)}`;
    if (/error|rejected|threw|violation/i.test(event)) console.error(line);
    else if (/timeout/i.test(event)) console.warn(line);
    else console.info(line);
  } catch {
    // Diagnostics must never interrupt authentication.
  }
}

export function installGoogleAuthDiagnostics() {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  if (installedCleanup) return installedCleanup;

  const observedScripts = new WeakSet();

  const observeScript = (script) => {
    if (!script || script.tagName !== "SCRIPT" || observedScripts.has(script)) return;
    const url = safeUrlInfo(script.src);
    if (!url) return;
    observedScripts.add(script);

    script.addEventListener("load", () => {
      logGoogleAuthDiagnostic("google-script-loaded", { script: url });
      window.setTimeout(() => {
        logGoogleAuthDiagnostic("google-script-state-after-load", { script: url });
      }, 0);
    }, { once: true });

    script.addEventListener("error", (event) => {
      logGoogleAuthDiagnostic("google-script-load-error", {
        script: url,
        eventType: event.type,
      });
    }, { once: true });
  };

  const onWindowError = (event) => {
    const targetUrl = safeUrlInfo(event.target?.src || event.target?.href);
    const message = String(event.message || "");
    if (targetUrl || /gapi|google|firebase|identitytoolkit|iframe/i.test(message)) {
      logGoogleAuthDiagnostic("window-error", {
        script: targetUrl || undefined,
        message: message.slice(0, 500) || "Script/resource error without a message",
        filename: safeUrlInfo(event.filename) || undefined,
        line: event.lineno || undefined,
        column: event.colno || undefined,
      });
    }
  };

  const onUnhandledRejection = (event) => {
    const error = event.reason;
    const details = getGoogleAuthErrorDetails(error);
    if (/gapi|google|firebase|auth|iframe|identitytoolkit/i.test(
      `${details.code || ""} ${details.message || ""}`
    )) {
      logGoogleAuthDiagnostic("unhandled-auth-rejection", { error: details });
    }
  };

  const onSecurityPolicyViolation = (event) => {
    const blocked = safeUrlInfo(event.blockedURI);
    if (blocked || /google|firebase|script|connect/i.test(event.violatedDirective || "")) {
      logGoogleAuthDiagnostic("security-policy-violation", {
        blocked: blocked || event.blockedURI || "unknown",
        directive: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        disposition: event.disposition,
        sourceFile: safeUrlInfo(event.sourceFile) || undefined,
        line: event.lineNumber || undefined,
      });
    }
  };

  for (const script of document.scripts) observeScript(script);

  const observer = typeof MutationObserver !== "undefined"
    ? new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.tagName === "SCRIPT") observeScript(node);
          if (node.querySelectorAll) {
            for (const nestedScript of node.querySelectorAll("script")) observeScript(nestedScript);
          }
        }
      }
    })
    : null;

  observer?.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("error", onWindowError, true);
  window.addEventListener("unhandledrejection", onUnhandledRejection);
  document.addEventListener("securitypolicyviolation", onSecurityPolicyViolation);

  logGoogleAuthDiagnostic("diagnostics-installed");
  for (const delay of [0, 500, 1500, 4000]) {
    window.setTimeout(() => {
      logGoogleAuthDiagnostic("startup-snapshot", { delayMs: delay });
    }, delay);
  }

  installedCleanup = () => {
    observer?.disconnect();
    window.removeEventListener("error", onWindowError, true);
    window.removeEventListener("unhandledrejection", onUnhandledRejection);
    document.removeEventListener("securitypolicyviolation", onSecurityPolicyViolation);
    installedCleanup = null;
  };

  return installedCleanup;
}
