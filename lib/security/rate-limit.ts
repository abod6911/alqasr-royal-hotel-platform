import { RateLimitError } from "./errors";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  consume(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<RateLimitResult>;
}

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

class InMemorySlidingWindowStore implements RateLimitStore {
  private readonly buckets = new Map<string, BucketEntry>();
  private lastCleanup = Date.now();

  async consume(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<RateLimitResult> {
    const now = Date.now();
    this.cleanupIfNeeded(now);

    const windowStart = now - windowMs;
    const existing = this.buckets.get(key);
    const activeTimestamps = existing
      ? existing.timestamps.filter((ts) => ts > windowStart)
      : [];

    if (activeTimestamps.length >= maxRequests) {
      const oldest = activeTimestamps[0] ?? now;
      const resetAt = oldest + windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
      this.buckets.set(key, {
        timestamps: activeTimestamps,
        expiresAt: resetAt,
      });
      return {
        allowed: false,
        remaining: 0,
        resetAt,
        retryAfterSeconds,
      };
    }

    activeTimestamps.push(now);
    const resetAt = (activeTimestamps[0] ?? now) + windowMs;
    this.buckets.set(key, {
      timestamps: activeTimestamps,
      expiresAt: now + windowMs,
    });

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - activeTimestamps.length),
      resetAt,
      retryAfterSeconds: 0,
    };
  }

  private cleanupIfNeeded(now: number): void {
    if (now - this.lastCleanup < 60_000) return;
    this.lastCleanup = now;
    for (const [k, entry] of this.buckets.entries()) {
      if (entry.expiresAt <= now) {
        this.buckets.delete(k);
      }
    }
  }
}

export class RateLimiter {
  private readonly store: RateLimitStore;
  private readonly namespace: string;
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(options: {
    namespace: string;
    maxRequests: number;
    windowMs: number;
    store?: RateLimitStore;
  }) {
    this.namespace = options.namespace;
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.store = options.store ?? new InMemorySlidingWindowStore();
  }

  async check(identifier: string): Promise<RateLimitResult> {
    const key = `${this.namespace}:${identifier}`;
    return this.store.consume(key, this.maxRequests, this.windowMs);
  }
}

export const loginRateLimiter = new RateLimiter({
  namespace: "auth_login",
  maxRequests: 5,
  windowMs: 60_000,
});

export const bookingRateLimiter = new RateLimiter({
  namespace: "booking_create",
  maxRequests: 10,
  windowMs: 60_000,
});

export const roomPinRateLimiter = new RateLimiter({
  namespace: "room_pin_verify",
  maxRequests: 5,
  windowMs: 5 * 60_000,
});

export const apiMutationRateLimiter = new RateLimiter({
  namespace: "api_mutation",
  maxRequests: 30,
  windowMs: 60_000,
});

export const bookingLookupRateLimiter = new RateLimiter({
  namespace: "booking_lookup",
  maxRequests: 5,
  windowMs: 5 * 60_000,
});

export const pricingQuoteRateLimiter = new RateLimiter({
  namespace: "pricing_quote",
  maxRequests: 40,
  windowMs: 60_000,
});

/**
 * Extracts client IP safely from standard proxy headers without throwing.
 */
export function getClientIp(req?: Request | Headers | null): string {
  if (!req) return "unknown";
  const headers = req instanceof Headers ? req : req.headers;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "unknown";
}

export async function enforceRateLimit(
  limiter: RateLimiter,
  identifier: string,
  errorMessage?: string
): Promise<RateLimitResult> {
  const result = await limiter.check(identifier);
  if (!result.allowed) {
    throw new RateLimitError(result.retryAfterSeconds, errorMessage);
  }
  return result;
}
