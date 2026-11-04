/**
 * In-memory TTL cache with a size cap. Expiry is lazy, so the cap is what bounds
 * memory: past it, the oldest entry goes (a Map iterates in insertion order).
 */
export function createCache(ttlMs, maxEntries) {
  const entries = new Map();

  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return null;
      if (Date.now() - entry.cachedAt <= ttlMs) return entry.value;
      entries.delete(key);
      return null;
    },

    set(key, value) {
      entries.delete(key);
      entries.set(key, { value, cachedAt: Date.now() });
      if (entries.size > maxEntries) entries.delete(entries.keys().next().value);
    },
  };
}
