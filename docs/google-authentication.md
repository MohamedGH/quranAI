# Google authentication setup

QuranAI supports Google sign-in on the Web/PWA and in the Capacitor Android app. The repository contains the client code and Android plugin wiring; credentials and provider enablement must be configured in Firebase.

## Web and PWA

1. Enable Google in Firebase Console → Authentication → Sign-in method.
2. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID in the build environment. VITE_FIREBASE_AUTH_DOMAIN is optional and defaults to the project auth domain.
3. Add the deployed hostname to Firebase Console → Authentication → Settings → Authorized domains.
4. Rebuild and redeploy after changing Vite variables; they are embedded into the client bundle at build time.

The Web flow uses a popup first and switches to signInWithRedirect only when the browser blocks or does not support popups. Redirect auth also depends on the Firebase auth helper domain and authorized-domain configuration.

The app also attempts the popup from an embedded preview instead of refusing Google sign-in up front. If the preview sandbox blocks popups, it shows an action to open the same app URL in a normal browser tab. It deliberately does not start a full-page redirect from inside an iframe, because embedded browsers can block top-level navigation. Once opened as a top-level page, a blocked popup falls back to redirect. The redirect result is consumed once so React re-renders cannot consume it twice.

## Android / Capacitor

1. Register an Android app in the same Firebase project with package name com.quranpath.app.
2. Add SHA-1 fingerprints for the debug build and every release signing certificate. When distributing through Google Play, also add the Play App Signing certificate.
3. Enable Google in Firebase Authentication, then download a fresh google-services.json. It must include the OAuth Web client entry (client type 3).
4. Place that file at android/app/google-services.json. It is intentionally ignored by Git and must not be committed.
5. Keep google.com in the FirebaseAuthentication.providers list. android/variables.gradle must include rgcfaIncludeGoogle = true.
6. After changing native plugin configuration, run npx cap update and rebuild/reinstall the Android application.

Do not hardcode default_web_client_id in strings.xml: the Google Services Gradle plugin generates the correct OAuth Web client ID from google-services.json. A Firebase Android App ID (the value beginning with 1:) is not an OAuth client ID.

## Common failures

- Domain not authorized / invalid API key: check the Web Vite config and Firebase Authorized domains.
- No provider dependencies found: check rgcfaIncludeGoogle = true, run npx cap update and rebuild.
- No credentials available: add a Google account to the Android device/emulator and update Google Play services.
- Google sign-in fails after changing SHA fingerprints or enabling the provider: download and install a fresh google-services.json.


## Firebase Hosting on `web.app`

When the app is deployed to the default Firebase Hosting `<project>.web.app` domain, the web SDK automatically uses that exact hostname as `authDomain`. This keeps the app and Firebase Auth redirect helper on the same origin and avoids third-party storage restrictions.

For Google OAuth, keep the existing Firebase callback URI and add this URI to the Google OAuth web client:
`https://quran-learn26.web.app/__/auth/handler`

The `quran-learn26.web.app` host must also remain in Firebase Authentication's Authorized domains list. After changing the app code, run `npm run build` and `npx firebase-tools deploy --only hosting --project quran-learn26`.


## Automatic production deployment on every push to `main`

The GitHub Actions workflow `.github/workflows/quiz-regression.yml` runs the regression suite and builds the Vite app on every push. For pushes to `main`, it then deploys the generated `dist/` directory to the Firebase Hosting live channel for `quran-learn26`. Pull requests run tests and build only; they do not publish to production.

Before the first automatic deployment, configure this encrypted GitHub Actions **repository secret** under **Settings → Secrets and variables → Actions**:

- `FIREBASE_SERVICE_ACCOUNT_QURAN_LEARN26`: the complete JSON key for a Google Cloud service account authorized to deploy to Firebase Hosting.

The six `VITE_FIREBASE_*` values are public Firebase client configuration (they are already embedded in the browser bundle), so the workflow supplies the values for project `quran-learn26` directly during the Vite build; they do not need to be duplicated as GitHub secrets. Create a dedicated Google Cloud service account and grant it **Firebase Hosting Admin** (`roles/firebasehosting.admin`) and **API Keys Viewer** (`roles/serviceusage.apiKeysViewer`). Store its complete JSON key as the GitHub repository secret; never commit the JSON key or add it as an environment-only secret. The workflow validates that the JSON is valid and belongs to project `quran-learn26` before building/deploying.

After these secrets are configured, every successful push to `main` automatically deploys the site to:

`https://quran-learn26.web.app`
