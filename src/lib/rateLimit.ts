import { NextResponse } from 'next/server';

interface RateBucket {
  count: number;
  resetAt: number;
}

const globalRate = globalThis as unknown as {
  __shopaccRateLimit?: Map<string, RateBucket>;
  __shopaccRateLastPrune?: number;
};

const buckets = (globalRate.__shopaccRateLimit ??= new Map<string, RateBucket>());

function pruneExpired(now: number): void {
  const lastPrune = globalRate.__shopaccRateLastPrune ?? 0;
  if (now - lastPrune < 60_000 && buckets.size < 4000) return;
  globalRate.__shopaccRateLastPrune = now;

  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }

  // Hard cap to prevent memory exhaustion during distributed floods
  if (buckets.size > 8000) {
    const excess = buckets.size - 5000;
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      if (++removed >= excess) break;
    }
  }
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  pruneExpired(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, retryAfterSec: 0 };
  }

  existing.count += 1;
  if (existing.count > maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSec: 0,
  };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

export function rateLimitError(retryAfterSec: number, message?: string) {
  return NextResponse.json(
    {
      status: false,
      message:
        message ||
        `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${retryAfterSec} giây.`,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSec),
      },
    },
  );
}
