export const LAST_ROUTE_STORAGE_KEY = "quran_last_app_route_v1";

const isValidStoredRoute = (value) =>
  typeof value === "string" &&
  value.startsWith("/") &&
  !value.startsWith("//") &&
  !/[\r\n]/.test(value) &&
  value !== "/" &&
  /^\/[a-z0-9-]+(?:\/[^\s]*)?(?:\?[^\s]*)?$/i.test(value);

export const getStartupRouteToRestore = (currentHash, storedRoute) => {
  const hash = String(currentHash || "").trim();
  const currentRoute = hash.startsWith("#") ? hash.slice(1) : hash;
  // A real deep link always wins. Only an empty/root hash is eligible for restore.
  if (currentRoute && currentRoute !== "/") return null;
  return isValidStoredRoute(storedRoute) ? storedRoute : null;
};

export const persistCurrentRoute = (pathname, search = "", storage) => {
  const route = \`${String(pathname || "")}${String(search || "")}\`;
  if (!isValidStoredRoute(route) || !storage?.setItem) return false;
  try {
    storage.setItem(LAST_ROUTE_STORAGE_KEY, route);
    return true;
  } catch {
    return false;
  }
};
