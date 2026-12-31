// ─── Global Tooltip Manager ─────────────────────────────────────────────────
// Suppresses native `title` tooltips and custom glossary tooltips globally
// when the user disables tooltips in preferences, and restores them cleanly
// when re-enabled.

const DISABLED_TITLE_ATTR = "data-disabled-title";
export const TOOLTIPS_CHANGED_EVENT = "quran:tooltips-changed";

let activeEnabled = true;
let activeObserver = null;
let listenersInstalled = false;

export function areTooltipsEnabled() {
  if (typeof document === "undefined" || !document.documentElement) {
    return activeEnabled;
  }
  return document.documentElement.dataset.tooltipsDisabled !== "true";
}

function stripTitleFromElement(el) {
  if (!el || el.nodeType !== 1 || typeof el.hasAttribute !== "function") return;
  if (!el.hasAttribute("title")) return;
  const current = el.getAttribute("title");
  if (current !== null) {
    if (!el.hasAttribute(DISABLED_TITLE_ATTR) || current !== "") {
      el.setAttribute(DISABLED_TITLE_ATTR, current);
    }
    el.removeAttribute("title");
  }
}

function restoreTitleOnElement(el) {
  if (!el || el.nodeType !== 1 || typeof el.hasAttribute !== "function") return;
  if (!el.hasAttribute(DISABLED_TITLE_ATTR)) return;
  const original = el.getAttribute(DISABLED_TITLE_ATTR);
  el.removeAttribute(DISABLED_TITLE_ATTR);
  if (original !== null && !el.hasAttribute("title")) {
    el.setAttribute("title", original);
  }
}

function stripTitlesInSubtree(root) {
  if (!root) return;
  if (root.nodeType === 1) {
    stripTitleFromElement(root);
    if (typeof root.querySelectorAll === "function") {
      root.querySelectorAll("[title]").forEach(stripTitleFromElement);
    }
  } else if (typeof root.querySelectorAll === "function") {
    root.querySelectorAll("[title]").forEach(stripTitleFromElement);
  }
}

function restoreTitlesInSubtree(root) {
  if (!root) return;
  if (root.nodeType === 1) {
    restoreTitleOnElement(root);
    if (typeof root.querySelectorAll === "function") {
      root.querySelectorAll(`[${DISABLED_TITLE_ATTR}]`).forEach(restoreTitleOnElement);
    }
  } else if (typeof root.querySelectorAll === "function") {
    root.querySelectorAll(`[${DISABLED_TITLE_ATTR}]`).forEach(restoreTitleOnElement);
  }
}

function handlePointerOrFocusSuppress(event) {
  if (activeEnabled) return;
  const target = event?.target;
  if (!target || target.nodeType !== 1) return;
  let el = target;
  while (el && el.nodeType === 1) {
    stripTitleFromElement(el);
    el = el.parentElement;
  }
}

let pendingStripNodes = new Set();
let idleStripHandle = null;
let idleStripUsesTimeout = false;

function cancelScheduledStrip() {
  if (idleStripHandle == null) return;
  if (idleStripUsesTimeout) {
    clearTimeout(idleStripHandle);
  } else if (typeof window !== "undefined" && typeof window.cancelIdleCallback === "function") {
    window.cancelIdleCallback(idleStripHandle);
  }
  idleStripHandle = null;
}

function flushPendingStripNodes() {
  idleStripHandle = null;
  if (activeEnabled || pendingStripNodes.size === 0) {
    pendingStripNodes.clear();
    return;
  }
  const nodes = Array.from(pendingStripNodes);
  pendingStripNodes.clear();
  for (const node of nodes) {
    if (node?.isConnected !== false) stripTitlesInSubtree(node);
  }
}

function scheduleStripNode(node) {
  if (!node || node.nodeType !== 1) return;
  pendingStripNodes.add(node);
  if (idleStripHandle != null) return;
  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    idleStripUsesTimeout = false;
    idleStripHandle = window.requestIdleCallback(flushPendingStripNodes, { timeout: 300 });
  } else {
    idleStripUsesTimeout = true;
    idleStripHandle = setTimeout(flushPendingStripNodes, 80);
  }
}

function detachObserver() {
  cancelScheduledStrip();
  pendingStripNodes.clear();
  if (activeObserver) {
    activeObserver.disconnect();
    activeObserver = null;
  }
}

function detachListeners() {
  if (!listenersInstalled || typeof document === "undefined") return;
  document.removeEventListener("mouseover", handlePointerOrFocusSuppress, true);
  document.removeEventListener("focusin", handlePointerOrFocusSuppress, true);
  listenersInstalled = false;
}

export function applyTooltipsEnabled(enabled) {
  const nextEnabled = enabled !== false;
  activeEnabled = nextEnabled;
  if (typeof document === "undefined" || !document.documentElement) {
    return () => {};
  }

  document.documentElement.dataset.tooltipsDisabled = nextEnabled ? "false" : "true";

  if (nextEnabled) {
    detachObserver();
    detachListeners();
    restoreTitlesInSubtree(document);
  } else {
    stripTitlesInSubtree(document);
    if (!listenersInstalled) {
      document.addEventListener("mouseover", handlePointerOrFocusSuppress, true);
      document.addEventListener("focusin", handlePointerOrFocusSuppress, true);
      listenersInstalled = true;
    }
    if (!activeObserver && typeof MutationObserver !== "undefined" && document.body) {
      activeObserver = new MutationObserver((mutations) => {
        if (activeEnabled) return;
        for (const mutation of mutations) {
          if (mutation.type === "attributes" && mutation.attributeName === "title") {
            stripTitleFromElement(mutation.target);
          } else if (mutation.type === "childList" && mutation.addedNodes?.length) {
            mutation.addedNodes.forEach(scheduleStripNode);
          }
        }
      });
      activeObserver.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["title"],
      });
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new CustomEvent(TOOLTIPS_CHANGED_EVENT, { detail: { enabled: nextEnabled } }));
    } catch {
      // Ignore CustomEvent failure in restricted environments.
    }
  }

  return () => {
    detachObserver();
    detachListeners();
  };
}
