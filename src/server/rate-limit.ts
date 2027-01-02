import { NextRequest } from "next/server";
import { getSql } from "@/db";

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();
const DB_CLEANUP_INTERVAL_MS = 30_000;
let lastDbCleanupAt = 0;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Extracts a client IP safely without blindly trusting spoofed first-hop x-forwarded-for.
 */
export function getSafeClientIp(req: NextRequest): string {
  const vercelIp = req.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    const first = vercelIp.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      return hops[hops.length - 1];
    }
  }
  return "unknown";
}

/**
 * Persistent PostgreSQL rate limiter with graceful in-memory fallback when DATABASE_URL is unset.
 */
export async function checkRateLimit(
  bucketKey: string,
  limit = 10,
  windowMs = 60 * 1000
): Promise<RateLimitResult> {
  const now = Date.now();
  const db = getSql();

  if (db) {
    // Timestamp-throttled TTL cleanup of expired rate-limit rows (at most once per 30s)
    if (now - lastDbCleanupAt >= DB_CLEANUP_INTERVAL_MS) {
      lastDbCleanupAt = now;
      void db`DELETE FROM rate_limits WHERE reset_at < NOW()`.catch(() => {
        // Non-critical housekeeping; primary rate limit check proceeds
      });
    }

    const nextResetIso = new Date(now + windowMs).toISOString();
    const rows = await db`
      INSERT INTO rate_limits (key, count, reset_at)
      VALUES (${bucketKey}, 1, ${nextResetIso}::timestamptz)
      ON CONFLICT (key) DO UPDATE SET
        count = CASE
          WHEN rate_limits.reset_at <= NOW() THEN 1
          ELSE rate_limits.count + 1
        END,
        reset_at = CASE
          WHEN rate_limits.reset_at <= NOW() THEN ${nextResetIso}::timestamptz
          ELSE rate_limits.reset_at
        END
      RETURNING count, reset_at
    `;

    const row = rows[0];
    const count = Number(row?.count ?? 1);
    const resetAtMs = row?.reset_at ? new Date(String(row.reset_at)).getTime() : now + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now) / 1000));
    return { allowed: count <= limit, retryAfterSeconds };
  }

  if (memoryBuckets.size > 1000) {
    for (const [k, v] of memoryBuckets.entries()) {
      if (now >= v.resetAt) memoryBuckets.delete(k);
    }
  }

  const entry = memoryBuckets.get(bucketKey);
  if (!entry || now >= entry.resetAt) {
    memoryBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }
  entry.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return { allowed: entry.count <= limit, retryAfterSeconds };
}

export function resetMemoryRateLimitsForTests(): void {
  memoryBuckets.clear();
}
