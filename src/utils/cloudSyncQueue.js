/**
 * Serializes cloud writes for one authenticated session.
 *
 * Every request marks the local snapshot as dirty. Requests received during an
 * in-flight write are coalesced into one follow-up write, which reads the latest
 * Redux/local state. A failed write keeps the queue dirty but does not spin in a
 * retry loop; a later state change or online/reconnect event can retry it.
 */
export function createCloudSyncQueue({ sync, isActive = () => true } = {}) {
  if (typeof sync !== "function") {
    throw new TypeError("Cloud sync queue requires a sync function.");
  }
  if (typeof isActive !== "function") {
    throw new TypeError("Cloud sync queue isActive must be a function.");
  }

  let pending = false;
  let disposed = false;
  let inFlight = null;

  const drain = async () => {
    while (pending && !disposed) {
      if (!isActive()) return false;

      // Clear the flag before starting. Any request during the awaited write
      // sets it again and causes exactly one more pass with the latest state.
      pending = false;
      let succeeded;
      try {
        succeeded = await sync();
      } catch (error) {
        pending = true;
        throw error;
      }

      if (succeeded === false) {
        // Preserve the dirty state. The next explicit request retries it.
        pending = true;
        return false;
      }
    }

    return !disposed;
  };

  return {
    request() {
      if (disposed || !isActive()) return Promise.resolve(false);
      pending = true;
      if (inFlight) return inFlight;

      inFlight = drain().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },

    dispose() {
      disposed = true;
      pending = false;
    },

    get pending() {
      return pending;
    },

    get inFlight() {
      return Boolean(inFlight);
    },
  };
}
