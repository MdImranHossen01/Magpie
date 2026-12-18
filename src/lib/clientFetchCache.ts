/* eslint-disable @typescript-eslint/no-explicit-any */
interface CacheEntry {
  data: any;
  expiresAt: number;
}

const dataCache = new Map<string, CacheEntry>();
const pendingCache = new Map<string, Promise<any>>();

export async function fetchCachedJson(url: string, ttlMs = 5 * 60 * 1000): Promise<any | null> {
  const now = Date.now();
  const cached = dataCache.get(url);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const existing = pendingCache.get(url);
  if (existing) {
    return existing;
  }

  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) return null;
      const json = await res.json();
      dataCache.set(url, { data: json, expiresAt: Date.now() + ttlMs });
      return json;
    })
    .catch(() => null)
    .finally(() => {
      pendingCache.delete(url);
    });

  pendingCache.set(url, promise);
  return promise;
}

export function invalidateClientCache(url: string) {
  dataCache.delete(url);
}
