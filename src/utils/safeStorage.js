// Storage helpers must be local and side-effect free.
// Never monkey-patch JSON, Storage, Response, Canvas, or global error handlers:
// Firebase Auth and Google's gapi loader rely on the browser's native APIs.

export function sanitizeLocalStorage() {
  if (typeof window === "undefined") return;
  try {
    const storage = window.localStorage;
    const keysToRemove = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key) continue;
      const value = storage.getItem(key);
      if (value === "undefined" || value === "NaN" || value?.trim?.() === "undefined") {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) storage.removeItem(key);
  } catch (error) {
    console.warn("Could not sanitize localStorage:", error);
  }
}

export function safeJsonParse(raw, fallback = null) {
  if (raw === null || raw === undefined || raw === "" || raw === "undefined" || raw === "null" || raw === "NaN") {
    return fallback;
  }
  if (typeof raw === "string" && raw.trim() === "undefined") return fallback;
  try {
    const value = JSON.parse(raw);
    return value === undefined ? fallback : value;
  } catch {
    return fallback;
  }
}

export function safeGetItem(key, fallback = null) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    return safeJsonParse(window.localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

export function safeSetItem(key, value) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (value === undefined) {
      window.localStorage.removeItem(key);
      return;
    }
    const serialized = JSON.stringify(value);
    if (serialized === undefined) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, serialized);
  } catch (error) {
    console.warn(`Could not set ${key} in localStorage:`, error);
  }
}

export function safeRemoveItem(key) {
  try {
    if (typeof window !== "undefined" && window.localStorage) window.localStorage.removeItem(key);
  } catch {}
}

// Keep legacy cleanup behavior, but never alter native browser APIs.
sanitizeLocalStorage();
