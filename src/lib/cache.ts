interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const globalCache = globalThis as unknown as {
  __shopaccCache?: Map<string, CacheEntry<unknown>>;
  __shopaccInflight?: Map<string, Promise<unknown>>;
};

const store = (globalCache.__shopaccCache ??= new Map<string, CacheEntry<unknown>>());
const inflight = (globalCache.__shopaccInflight ??= new Map<string, Promise<unknown>>());

export const HOME_CACHE_KEY = 'trang_chu_du_lieu_v2';
export const SITE_CONFIG_CACHE_KEY = 'cau_hinh_site_v2';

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

export async function coalesceCache<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const cached = getCache<T>(key);
  if (cached !== null) return cached;

  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const pending = loader()
    .then((result) => {
      setCache(key, result, ttlSeconds);
      return result;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, pending);
  return pending;
}

export function forgetCache(key: string): void {
  store.delete(key);
}
