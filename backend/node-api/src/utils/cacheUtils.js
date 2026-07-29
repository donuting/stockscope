// Utility functions for caching with TTL (Time To Live)
function createCache(ttlMs) {
  const map = new Map();
  return {
    get: (key) => {
      const entry = map.get(key);
      if (!entry) return null;
      if (Date.now() - entry.cachedAt > ttlMs) {
        map.delete(key);
        return null;
      }
      return entry.value;
    },
    set: (key, value, timestamp = Date.now()) => {
      map.set(key, { value, cachedAt: timestamp });
    },
    delete: (key) => map.delete(key),
    clear: () => map.clear()
  };
}

module.exports = { createCache };