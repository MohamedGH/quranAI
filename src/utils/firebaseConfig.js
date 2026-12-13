/**
 * Resolve the Firebase Auth helper host for the current browser origin.
 *
 * Firebase Hosting's <project>.web.app and <project>.firebaseapp.com
 * subdomains serve the same site, but redirect auth must use the app's
 * actual web.app origin to avoid cross-origin helper storage restrictions.
 */
export const resolveFirebaseAuthDomain = ({
  hostname = "",
  projectId = "",
  configuredAuthDomain = "",
} = {}) => {
  const hostingWebAppDomain = projectId ? `${projectId}.web.app` : "";
  if (hostname && hostingWebAppDomain && hostname.toLowerCase() === hostingWebAppDomain.toLowerCase()) {
    return hostname.toLowerCase();
  }

  return configuredAuthDomain || (projectId ? `${projectId}.firebaseapp.com` : "quran-app-demo.firebaseapp.com");
};
