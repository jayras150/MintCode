/**
 * Rate limiter berbasis Upstash Redis REST API (tanpa dependensi eksternal tambahan).
 * Jika UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN belum dikonfigurasi,
 * otomatis menggunakan fallback in-memory (aman untuk development lokal).
 */

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  source: "upstash" | "memory";
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

function cleanupExpiredBuckets(now: number) {
  if (memoryBuckets.size < 500) return;
  for (const [k, bucket] of memoryBuckets.entries()) {
    if (bucket.resetAt <= now) {
      memoryBuckets.delete(k);
    }
  }
}

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  cleanupExpiredBuckets(now);

  const windowMs = windowSeconds * 1000;
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    memoryBuckets.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAt,
      retryAfterSeconds: 0,
      source: "memory",
    };
  }

  existing.count += 1;
  const allowed = existing.count <= limit;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    source: "memory",
  };
}

/**
 * Menjalankan fixed-window rate limit menggunakan Upstash Redis REST pipeline (`INCR` + `EXPIRE` + `TTL`).
 */
export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const restUrl = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, "");
  const restToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!restUrl || !restToken) {
    return checkMemoryRateLimit(params.key, params.limit, params.windowSeconds);
  }

  const redisKey = `mintcode:rl:${params.key}`;
  try {
    const res = await fetch(`${restUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, params.windowSeconds, "NX"],
        ["TTL", redisKey],
      ]),
      cache: "no-store",
    });

    if (!res.ok) {
      return checkMemoryRateLimit(params.key, params.limit, params.windowSeconds);
    }

    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data[0]?.result ?? 1);
    const ttlRaw = Number(data[2]?.result ?? params.windowSeconds);
    const ttlSeconds = ttlRaw > 0 ? ttlRaw : params.windowSeconds;
    const allowed = count <= params.limit;

    return {
      allowed,
      limit: params.limit,
      remaining: Math.max(0, params.limit - count),
      resetAt: Date.now() + ttlSeconds * 1000,
      retryAfterSeconds: allowed ? 0 : ttlSeconds,
      source: "upstash",
    };
  } catch {
    return checkMemoryRateLimit(params.key, params.limit, params.windowSeconds);
  }
}

/**
 * Helper mengambil key tanggal UTC (`YYYY-MM-DD`) untuk batas kuota harian Free tier (7 pesan/hari).
 */
export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Hitung sisa detik hingga reset kuota harian UTC pukul 00:00 berikutnya.
 */
export function getSecondsUntilNextUtcDay(date: Date = new Date()): number {
  const next = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 1,
      0,
      0,
      0
    )
  );
  return Math.max(60, Math.ceil((next.getTime() - date.getTime()) / 1000));
}

export function extractClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return "unknown-ip";
}
