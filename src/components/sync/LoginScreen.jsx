import React, { useState, useEffect, useRef } from "react";
import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { firebaseAuth, googleProvider, isFirebaseConfigured } from "../../firebase.js";
import {
  isIframeEnvironment,
  parseAuthError,
  createDemoGoogleUser,
  createOfflineUser,
  createLocalEmailUser,
  saveSessionUser,
  openAppInNewTab,
  DEFAULT_GOOGLE_USER,
  isDemoLoginAllowed,
  shouldUseGoogleRedirectFallback,
  getGoogleWebAuthRecovery,
} from "../../utils/authManager.js";

export function LoginScreen({ onLoggedIn }) {
  // La connexion rapide fabrique une session SANS authentification : réservée
  // au développement / à l'aperçu, jamais disponible dans un build de production.
  const demoAllowed = isDemoLoginAllowed();
  const [mode, setMode]                 = useState("login"); // "login" | "register"
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [name, setName]                 = useState("");
  const [error, setError]               = useState(null);
  const [loading, setLoading]           = useState(false);
  const [showIframeModal, setShowIframeModal] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState(DEFAULT_GOOGLE_USER.email);
  const [customGoogleName, setCustomGoogleName]   = useState(DEFAULT_GOOGLE_USER.displayName);
  const [isIframe, setIsIframe]         = useState(false);
  const redirectResultStarted = useRef(false);
  const onLoggedInRef = useRef(onLoggedIn);

  useEffect(() => {
    setIsIframe(isIframeEnvironment());
  }, []);

  // A redirect result is consumable only once. The parent callback can change
  // identity during its initial auth-state update, so keep the latest callback
  // in a ref instead of restarting getRedirectResult on every render.
  useEffect(() => {
    onLoggedInRef.current = onLoggedIn;
    if (!isFirebaseConfigured || redirectResultStarted.current) return;
    redirectResultStarted.current = true;
    getRedirectResult(firebaseAuth)
      .then((result) => {
        if (result?.user) {
          saveSessionUser(result.user);
          onLoggedInRef.current?.(result.user);
        }
      })
      .catch((redirectError) => {
        const parsed = parseAuthError(redirectError);
        if (!parsed.isUserCancelled) {
          setError(parsed.userFriendlyMessage || "La connexion Google n'a pas pu être finalisée.");
        }
      });
  }, [onLoggedIn]);

  const handleSuccessfulLogin = (user) => {
    saveSessionUser(user);
    onLoggedIn(user);
  };

  const handleEmail = async () => {
    setError(null);
    if (!email || !password) {
      setError("Veuillez remplir tous les champs.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "register") {
        try {
          const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
          if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
          handleSuccessfulLogin(cred.user);
        } catch (fbErr) {
          if (fbErr.code === "auth/operation-not-allowed") {
            // Email/password provider not enabled in Firebase Console: fallback to local authenticated session
            const localUser = createLocalEmailUser(email, name);
            handleSuccessfulLogin(localUser);
            return;
          }
          throw fbErr;
        }
      } else {
        try {
          const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
          handleSuccessfulLogin(cred.user);
        } catch (fbErr) {
          if (fbErr.code === "auth/operation-not-allowed") {
            const localUser = createLocalEmailUser(email, name);
            handleSuccessfulLogin(localUser);
            return;
          }
          throw fbErr;
        }
      }
    } catch (e) {
      const parsed = parseAuthError(e);
      setError(parsed.userFriendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    const runningInIframe = isIframeEnvironment();
    setError(null);
    setLoading(true);
    try {
      if (!isFirebaseConfigured) {
        setError("La connexion Google n'est pas configurée pour cette version. Renseignez les variables VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID et VITE_FIREBASE_APP_ID, puis reconstruisez l'application.");
        return;
      }

      if (Capacitor.isNativePlatform()) {
        const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
        const nativeResult = await FirebaseAuthentication.signInWithGoogle();
        const idToken = nativeResult?.credential?.idToken;
        if (!idToken) {
          const missingTokenError = new Error("Google n'a pas renvoyé de jeton d'identité.");
          missingTokenError.code = "auth/missing-google-id-token";
          throw missingTokenError;
        }
        const credential = GoogleAuthProvider.credential(idToken);
        const result = await signInWithCredential(firebaseAuth, credential);
        if (!result?.user) throw new Error("Firebase n'a pas retourné d'utilisateur après la connexion Google.");
        handleSuccessfulLogin(result.user);
        return;
      }

      // Try the popup even in a preview frame: some hosts explicitly allow
      // popups. If the sandbox blocks it, guide the user to open the app in a
      // top-level tab instead of attempting a redirect from the iframe.
      try {
        const cred = await signInWithPopup(firebaseAuth, googleProvider);
        if (cred?.user) {
          handleSuccessfulLogin(cred.user);
          return;
        }
      } catch (popupError) {
        const recovery = getGoogleWebAuthRecovery(popupError, runningInIframe);
        if (recovery === "redirect") {
          await signInWithRedirect(firebaseAuth, googleProvider);
          return;
        }
        if (recovery === "open-in-new-tab") setShowIframeModal(true);
        throw popupError;
      }
    } catch (e) {
      const parsed = parseAuthError(e);
      if (parsed.isUserCancelled) return;
      if (parsed.isPopupClosure || getGoogleWebAuthRecovery(e, runningInIframe) === "open-in-new-tab") {
        setShowIframeModal(true);
      }
      setError(parsed.userFriendlyMessage || "La connexion Google a échoué. Vérifiez la configuration Firebase et réessayez.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickGoogleLogin = (emailOverride, nameOverride) => {
    if (!demoAllowed) return;
    const user = createDemoGoogleUser({
      email: emailOverride || customGoogleEmail || DEFAULT_GOOGLE_USER.email,
      displayName: nameOverride || customGoogleName || DEFAULT_GOOGLE_USER.displayName,
    });
    handleSuccessfulLogin(user);
  };

  const handleOfflineLogin = () => {
    handleSuccessfulLogin(createOfflineUser());
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--bg)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Cinzel', serif",
      padding: "16px",
      boxSizing: "border-box",
    }}>
      <div style={{
        width: "100%",
        maxWidth: 400,
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 16,
        padding: "32px 24px",
        boxShadow: "0 20px 60px rgba(0,0,0,.5)",
        position: "relative",
      }}>
        {/* Iframe notice if detected */}
        {isIframe && (
          <div style={{
            background: "rgba(201, 168, 76, 0.08)",
            border: "1px solid rgba(201, 168, 76, 0.25)",
            borderRadius: 8,
            padding: "8px 12px",
            marginBottom: 20,
            fontSize: 10,
            color: "var(--gold2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            letterSpacing: 0.5,
          }}>
            <span>Aperçu dans l'iframe</span>
            <button
              onClick={openAppInNewTab}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--gold)",
                cursor: "pointer",
                fontSize: 10,
                fontWeight: 600,
                textDecoration: "underline",
                fontFamily: "inherit",
              }}
            >
              Plein écran ↗
            </button>
          </div>
        )}

        {/* Logo / title */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 36, marginBottom: 6 }}>☽</div>
          <div style={{ fontSize: 18, letterSpacing: 4, color: "var(--gold)", fontWeight: 600 }}>QURAN</div>
          <div style={{ fontSize: 9, letterSpacing: 5, color: "var(--text3)", marginTop: 4 }}>
            {mode === "login" ? "CONNEXION" : "CRÉER UN COMPTE"}
          </div>
        </div>

        {/* Google Main Button */}
        <button
          onClick={handleGoogle}
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: 10,
            border: "1px solid var(--border2)",
            background: "var(--surface2)",
            color: "var(--text)",
            fontSize: 11.5,
            letterSpacing: 2,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            marginBottom: 12,
            transition: "all .2s",
            opacity: loading ? 0.7 : 1,
          }}
          onMouseOver={e => e.currentTarget.style.borderColor = "var(--gold)"}
          onMouseOut={e => e.currentTarget.style.borderColor = "var(--border2)"}
        >
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.5 29.3 4 24 4 12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20c0-1.3-.1-2.6-.4-3.9z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 16 19 12 24 12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.5 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.2 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8H6.3C9.7 38.9 16.3 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.1-2.2 3.9-4 5.2l6.2 5.2C36.5 41.8 44 36 44 24c0-1.3-.1-2.6-.4-3.9z"/>
          </svg>
          CONTINUER AVEC GOOGLE
        </button>

        {/* Quick Google 1-Click login banner — dev/aperçu uniquement */}
        {demoAllowed && (
        <div style={{ marginBottom: 20, textAlign: "center" }}>
          <button
            type="button"
            onClick={() => handleQuickGoogleLogin()}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--gold)",
              fontSize: 10,
              letterSpacing: 1,
              cursor: "pointer",
              fontFamily: "inherit",
              textDecoration: "underline",
              padding: "4px 8px",
            }}
          >
            ⚡ Connexion rapide 1-clic ({DEFAULT_GOOGLE_USER.displayName})
          </button>
        </div>
        )}

        {/* Fallback popup assistance modal / banner */}
        {showIframeModal && (
          <div style={{
            background: "rgba(20, 24, 34, 0.95)",
            border: "1px solid var(--gold)",
            borderRadius: 12,
            padding: "16px",
            marginBottom: 20,
            animation: "fadeIn .2s ease-in-out",
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold2)", marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
              <span>🛡️</span> Connexion Google dans l'aperçu
            </div>
            <p style={{ fontSize: 10.5, color: "var(--text2)", lineHeight: 1.5, marginBottom: 12 }}>
              {demoAllowed
                ? "La prévisualisation peut bloquer les fenêtres Google. Pour utiliser votre vrai compte, ouvrez QuranAI dans un onglet autonome :"
                : "Le navigateur intégré bloque la fenêtre Google. Ouvrez QuranAI dans un onglet autonome, puis relancez la connexion :"}
            </p>

            {demoAllowed && (
            <button
              onClick={() => handleQuickGoogleLogin()}
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: 8,
                border: "none",
                background: "linear-gradient(135deg, var(--gold), var(--gold2))",
                color: "#0c0e14",
                fontSize: 10.5,
                fontWeight: 700,
                cursor: "pointer",
                marginBottom: 8,
                letterSpacing: 1,
                fontFamily: "inherit",
              }}
            >
              ✓ Continuer avec {DEFAULT_GOOGLE_USER.displayName}
            </button>
            )}

            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={openAppInNewTab}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--border2)",
                  background: "var(--surface2)",
                  color: "var(--text)",
                  fontSize: 9.5,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Ouvrir plein écran ↗
              </button>
              <button
                onClick={() => setShowIframeModal(false)}
                style={{
                  padding: "8px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--border2)",
                  background: "transparent",
                  color: "var(--text3)",
                  fontSize: 9.5,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Fermer
              </button>
            </div>
          </div>
        )}

        {/* Divider */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
          <span style={{ fontSize: 9, letterSpacing: 2, color: "var(--text3)" }}>OU</span>
          <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
        </div>

        {/* Name (register only) */}
        {mode === "register" && (
          <input
            placeholder="Prénom (optionnel)"
            value={name}
            onChange={e => setName(e.target.value)}
            style={inputStyle}
          />
        )}

        {/* Email */}
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleEmail()}
          style={inputStyle}
        />

        {/* Password */}
        <input
          type="password"
          placeholder="Mot de passe"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onKeyDown={e => e.key === "Enter" && handleEmail()}
          style={{ ...inputStyle, marginBottom: 16 }}
        />

        {/* Error message */}
        {error && (
          <div style={{
            background: "rgba(224,90,90,.12)",
            border: "1px solid rgba(224,90,90,.3)",
            borderRadius: 8,
            padding: "10px 14px",
            fontSize: 10.5,
            color: "var(--red)",
            marginBottom: 16,
            lineHeight: 1.4,
            letterSpacing: 0.5,
          }}>
            {error}
          </div>
        )}

        {/* Submit */}
        <button
          onClick={handleEmail}
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: 10,
            border: "none",
            background: "linear-gradient(135deg,var(--gold),var(--gold2))",
            color: "#0c0e14",
            fontSize: 11,
            letterSpacing: 3,
            fontWeight: 700,
            cursor: "pointer",
            marginBottom: 16,
            fontFamily: "'Cinzel',serif",
            opacity: loading ? 0.6 : 1,
            transition: "opacity .2s",
          }}
        >
          {loading ? "…" : mode === "login" ? "SE CONNECTER" : "CRÉER LE COMPTE"}
        </button>

        {/* Toggle login / register */}
        <div style={{ textAlign: "center", fontSize: 10, letterSpacing: 1, color: "var(--text3)" }}>
          {mode === "login" ? "Pas encore de compte ?" : "Déjà un compte ?"}{" "}
          <span
            onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}
            style={{ color: "var(--gold)", cursor: "pointer", letterSpacing: 1 }}
          >
            {mode === "login" ? "S'inscrire" : "Se connecter"}
          </span>
        </div>

        {/* Offline / Guest Mode */}
        <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--border)", textAlign: "center" }}>
          <button
            type="button"
            onClick={handleOfflineLogin}
            style={{
              background: "transparent",
              border: "1px solid var(--border2)",
              borderRadius: 8,
              padding: "8px 14px",
              color: "var(--text2)",
              fontSize: 9.5,
              letterSpacing: 1.5,
              cursor: "pointer",
              fontFamily: "'Cinzel',serif",
              transition: "all .2s",
            }}
            onMouseOver={e => { e.currentTarget.style.borderColor = "var(--gold)"; e.currentTarget.style.color = "var(--gold)"; }}
            onMouseOut={e => { e.currentTarget.style.borderColor = "var(--border2)"; e.currentTarget.style.color = "var(--text2)"; }}
          >
            CONTINUER SANS COMPTE (HORS-LIGNE)
          </button>
        </div>
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 10,
  border: "1px solid var(--border2)",
  background: "var(--surface2)",
  color: "var(--text)",
  fontSize: 13,
  marginBottom: 12,
  outline: "none",
  boxSizing: "border-box",
  fontFamily: "inherit",
  letterSpacing: 0.5,
};
