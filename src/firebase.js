import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  connectAuthEmulator,
} from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import {
  initializeFirestore,
  setLogLevel,
  disableNetwork,
  connectFirestoreEmulator,
} from "firebase/firestore";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { resolveFirebaseAuthDomain } from "./utils/firebaseConfig.js";
import { logGoogleAuthDiagnostic, getGoogleAuthErrorDetails } from "./utils/googleAuthDiagnostics.js";

// ─── Firebase config ─────────────────────────────────────────────────────────
const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const envAppId = import.meta.env.VITE_FIREBASE_APP_ID;
const useFirebaseEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true";
const firebaseEmulatorHost = import.meta.env.VITE_FIREBASE_EMULATOR_HOST || "127.0.0.1";

export const isFirebaseConfigured = Boolean(
  useFirebaseEmulators || (envApiKey &&
  envProjectId &&
  envAppId &&
  !String(envApiKey).includes("Dummy") &&
  !String(envProjectId).includes("demo") &&
  !String(envAppId).includes("demo"))
);

export const firebaseConfig = {
  apiKey: envApiKey || "AIzaSyDummyKeyForMockOnly",
  // Par défaut, dérivé du projet configuré : l'ancien repli fixe
  // "quran-app-demo.firebaseapp.com" ne correspondait pas au vrai projet dès
  // que VITE_FIREBASE_AUTH_DOMAIN manquait, cassant les flux popup/redirect.
  authDomain: resolveFirebaseAuthDomain({
    hostname: typeof window !== "undefined" ? window.location.hostname : "",
    projectId: envProjectId,
    configuredAuthDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  }),
  projectId: envProjectId || "quran-app-demo",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "quran-app-demo.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
  appId: envAppId || "1:1234567890:web:demo",
};

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
// Do not install Firebase's browser popup/redirect resolver at startup.
// It eagerly loads Google's gapi.iframes module on some browsers. We pass the
// real browser resolver only when starting/consuming a Google redirect.
// Persistence remains durable on both web and Capacitor.
export const firebaseAuth = (() => {
  const persistence = Capacitor.isNativePlatform()
    ? [indexedDBLocalPersistence]
    : [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence];

  try {
    return initializeAuth(firebaseApp, { persistence });
  } catch (error) {
    if (error?.code === "auth/already-initialized") {
      logGoogleAuthDiagnostic("firebase-auth-already-initialized", {
        action: "reuse-existing-auth-instance",
      });
      return getAuth(firebaseApp);
    }
    logGoogleAuthDiagnostic("firebase-auth-initialize-error", {
      error: getGoogleAuthErrorDetails(error),
    });
    throw error;
  }
})();

if (useFirebaseEmulators) {
  // Emulator mode is opt-in at build time and must never be enabled in production.
  connectAuthEmulator(firebaseAuth, `http://${firebaseEmulatorHost}:9099`, { disableWarnings: true });
}

export { browserPopupRedirectResolver };

logGoogleAuthDiagnostic("firebase-auth-initialized", {
  platform: Capacitor.isNativePlatform() ? "native" : "web",
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  persistence: Capacitor.isNativePlatform() ? ["indexedDB"] : ["indexedDB", "localStorage", "sessionStorage"],
  redirectResolver: typeof browserPopupRedirectResolver,
});

// Initialize Firestore with long-polling to prevent WebChannel streaming dropouts in proxies & containers
export const firebaseDb = initializeFirestore(firebaseApp, {
  experimentalForceLongPolling: true,
});

export const firebaseStorage = getStorage(firebaseApp);

if (useFirebaseEmulators) {
  connectFirestoreEmulator(firebaseDb, firebaseEmulatorHost, 8080);
  connectStorageEmulator(firebaseStorage, firebaseEmulatorHost, 9199);
}

// Suppress internal Firestore connection warnings when offline or unconfigured
setLogLevel("silent");

// If not configured with valid production credentials, stay in offline mode to avoid 10s backend connection timeouts
if (!isFirebaseConfigured) {
  disableNetwork(firebaseDb).catch(() => {});
}

export const googleProvider = new GoogleAuthProvider();

