/* global __APP_BUILD_INFO__ */

// Injected at build time by vite.config.js. This identifies the exact deployed artifact.
export const BUILD_INFO = Object.freeze(__APP_BUILD_INFO__);
