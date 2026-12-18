import { afterEach, describe, expect, it, vi } from "vitest";
import { installVitePreloadRecovery } from "../src/utils/vitePreloadRecovery.js";

const createHarness = () => {
  const listeners = new Map();
  const values = new Map();
  const target = {
    addEventListener: vi.fn((name, callback) => listeners.set(name, callback)),
    removeEventListener: vi.fn((name) => listeners.delete(name)),
  };
  const storage = {
    getItem: vi.fn((key) => values.get(key) ?? null),
    setItem: vi.fn((key, value) => values.set(key, value)),
  };
  const reload = vi.fn();
  const logger = { warn: vi.fn(), error: vi.fn() };
  let timestamp = 10_000;

  return {
    target,
    storage,
    reload,
    logger,
    now: () => timestamp,
    get timestamp() { return timestamp; },
    set timestamp(value) { timestamp = value; },
    emit(resource) {
      const event = {
        payload: new Error(`Failed to fetch dynamically imported module: ${resource}`),
        preventDefault: vi.fn(),
      };
      listeners.get("vite:preloadError")?.(event);
      return event;
    },
  };
};

describe("Vite dynamic-import recovery", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("refreshes once when a lazy-loaded chunk is stale", () => {
    const harness = createHarness();
    installVitePreloadRecovery(harness);

    const event = harness.emit("/assets/PrononciationPage-old.js");

    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(harness.reload).toHaveBeenCalledOnce();
    expect(harness.storage.setItem).toHaveBeenCalledOnce();
    expect(harness.logger.warn).toHaveBeenCalledOnce();
  });

  it("does not enter a reload loop when the same chunk still fails after refresh", () => {
    const harness = createHarness();
    installVitePreloadRecovery(harness);

    const first = harness.emit("/assets/PrononciationPage-old.js");
    harness.timestamp += 5_000;
    const second = harness.emit("/assets/PrononciationPage-old.js");

    expect(first.preventDefault).toHaveBeenCalledOnce();
    expect(second.preventDefault).toHaveBeenCalledOnce();
    expect(harness.reload).toHaveBeenCalledOnce();
    expect(harness.logger.error).toHaveBeenCalledOnce();
  });

  it("allows a new recovery after the retry window expires", () => {
    const harness = createHarness();
    installVitePreloadRecovery(harness);

    harness.emit("/assets/PrononciationPage-old.js");
    harness.timestamp += 45_001;
    harness.emit("/assets/PrononciationPage-old.js");

    expect(harness.reload).toHaveBeenCalledTimes(2);
  });

  it("does not reload when the retry guard cannot be stored", () => {
    const harness = createHarness();
    harness.storage.setItem.mockImplementation(() => {
      throw new Error("storage unavailable");
    });
    installVitePreloadRecovery(harness);

    const event = harness.emit("/assets/PrononciationPage-old.js");

    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(harness.reload).not.toHaveBeenCalled();
    expect(harness.logger.error).toHaveBeenCalledOnce();
  });

  it("removes its event listener when disposed", () => {
    const harness = createHarness();
    const dispose = installVitePreloadRecovery(harness);

    dispose();

    expect(harness.target.removeEventListener).toHaveBeenCalledWith(
      "vite:preloadError",
      expect.any(Function)
    );
  });
});
