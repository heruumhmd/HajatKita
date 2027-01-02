import { NextRequest } from "next/server";
import { getSql } from "@/db";

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();
const DB_CLEANUP_INTERVAL_MS = 300_000;
const MAX_MEMORY_BUCKETS = 2000;
const MAX_BUCKET_KEY_LEN = 200;
const SAFE_IP_REGEX = /^[0-9a-fA-F:.]{2,45}$/;
let lastDbCleanupAt = 0;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

function sanitizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 45 || !SAFE_IP_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Extracts and validates a client IP without trusting spoofed headers or allowing key overflow.
 */
export function getSafeClientIp(req: NextRequest): string {
  const trustVercelHeader =
    process.env.VERCEL === "1" || process.env.NODE_ENV !== "production";

  if (trustVercelHeader) {
    const vercelIp = req.headers.get("x-vercel-forwarded-for");
    if (vercelIp) {
      const first = sanitizeIp(vercelIp.split(",")[0]);
      if (first) return first;
    }
  }

  const realIp = sanitizeIp(req.headers.get("x-real-ip"));
  if (realIp) return realIp;

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((s) => sanitizeIp(s))
      .filter((s): s is string => s !== null);
    if (hops.length > 0) {
      return hops[hops.length - 1];
    }
  }
  return "unknown";
}

/**
 * Persistent PostgreSQL rate limiter with graceful bounded in-memory fallback when DATABASE_URL is unset.
 */
export async function checkRateLimit(
  bucketKey: string,
  limit = 10,
  windowMs = 60 * 1000
): Promise<RateLimitResult> {
  const safeKey = bucketKey.slice(0, MAX_BUCKET_KEY_LEN);
  const now = Date.now();
  const db = getSql();

  if (db) {
    if (now - lastDbCleanupAt >= DB_CLEANUP_INTERVAL_MS) {
      lastDbCleanupAt = now;
      void db`DELETE FROM rate_limits WHERE reset_at < NOW()`.catch(() => {
        // Non-critical housekeeping; primary rate limit check proceeds
      });
    }

    const nextResetIso = new Date(now + windowMs).toISOString();
    const rows = await db`
      INSERT INTO rate_limits (key, count, reset_at)
      VALUES (${safeKey}, 1, ${nextResetIso}::timestamptz)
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

  if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
    for (const [k, v] of memoryBuckets.entries()) {
      if (now >= v.resetAt) memoryBuckets.delete(k);
    }
    while (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
      const oldestKey = memoryBuckets.keys().next().value;
      if (!oldestKey) break;
      memoryBuckets.delete(oldestKey);
    }
  }

  const entry = memoryBuckets.get(safeKey);
  if (!entry || now >= entry.resetAt) {
    memoryBuckets.delete(safeKey);
    memoryBuckets.set(safeKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }
  entry.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return { allowed: entry.count <= limit, retryAfterSeconds };
}

export function resetMemoryRateLimitsForTests(): void {
  memoryBuckets.clear();
}
