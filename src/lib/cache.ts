interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const globalCache = globalThis as unknown as {
  __shopaccCache?: Map<string, CacheEntry<unknown>>;
};

const store = (globalCache.__shopaccCache ??= new Map<string, CacheEntry<unknown>>());

export const HOME_CACHE_KEY = 'trang_chu_du_lieu_v1';
export const SITE_CONFIG_CACHE_KEY = 'cau_hinh_site_v1';

export function getCache<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCache<T>(key: string, value: T, ttlSeconds: number): void {
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export function forgetCache(key: string): void {
  store.delete(key);
}
