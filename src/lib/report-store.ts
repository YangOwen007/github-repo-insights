// A bounded, short-lived process cache also coalesces identical requests during a cache miss.
// Hosting instances do not share it. Rejected loads are never cached.
export function createReportStore<T>(
  ttl = 60000,
  capacity = 24,
  clock = Date.now,
) {
  type Entry = { promise: Promise<T>; expires: number; settled: boolean };
  const entries = new Map<string, Entry>();
  return {
    async get(key: string, load: () => Promise<T>) {
      const existing = entries.get(key);
      if (existing && existing.expires > clock()) {
        const cache = existing.settled ? "HIT" : "COALESCED";
        return { value: await existing.promise, cache };
      }
      entries.delete(key);
      if (entries.size >= capacity)
        entries.delete(entries.keys().next().value!);
      const entry: Entry = {
        promise: Promise.resolve().then(load),
        expires: Infinity,
        settled: false,
      };
      entries.set(key, entry);
      try {
        const value = await entry.promise;
        entry.settled = true;
        entry.expires = clock() + ttl;
        return { value, cache: "MISS" };
      } catch (error) {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      }
    },
  };
}
