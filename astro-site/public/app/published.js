// Public rows only. Admin and draft previews always use fresh authenticated queries.
const cache = new Map();
export function published(load) {
  const entry = cache.get(load);
  const age = entry ? Date.now() - entry.time : Infinity;
  if (age < 30000) return entry.ready;
  if (!entry?.refreshing) {
    const ready = load().then(value => {
      cache.set(load, { ready: Promise.resolve(value), time: Date.now() });
      return value;
    }).catch(error => {
      cache.delete(load);
      throw error;
    });
    if (age < 90000) {
      entry.refreshing = ready;
      ready.catch(() => {});
    } else cache.set(load, { ready, time: Date.now() });
  }
  return cache.get(load).ready;
}
