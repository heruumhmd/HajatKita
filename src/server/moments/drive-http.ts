import crypto from "node:crypto";

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 3000;

export type JsonBodyResult = { ok: true; data: unknown } | { ok: false };

export async function parseJsonBody(req: Request): Promise<JsonBodyResult> {
  try {
    const data = (await req.json()) as unknown;
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

export async function safeParseJson<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function readRequestBodyWithCap(
  req: Request,
  maxBytes: number
): Promise<{ ok: true; bytes: Buffer } | { ok: false; status: 413 }> {
  const headerLen = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(headerLen) && headerLen > maxBytes) {
    return { ok: false, status: 413 };
  }

  if (!req.body) {
    const ab = await req.arrayBuffer();
    if (ab.byteLength > maxBytes) return { ok: false, status: 413 };
    return { ok: true, bytes: Buffer.from(ab) };
  }

  const reader = req.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413 };
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return { ok: true, bytes: Buffer.concat(chunks, total) };
}

export function coalesceInFlight<T>(
  map: Map<string, Promise<T>>,
  key: string,
  work: () => Promise<T>
): Promise<T> {
  const existing = map.get(key);
  if (existing) {
    return existing;
  }
  const promise = work().finally(() => {
    if (map.get(key) === promise) {
      map.delete(key);
    }
  });
  map.set(key, promise);
  return promise;
}

export function computeRetryDelayMs(
  attempt: number,
  retryAfterHeader: string | null,
  baseDelayMs = 150
): number {
  if (retryAfterHeader) {
    const parsedSeconds = Number(retryAfterHeader.trim());
    if (Number.isFinite(parsedSeconds) && parsedSeconds >= 0) {
      return Math.min(MAX_RETRY_DELAY_MS, Math.round(parsedSeconds * 1000));
    }
  }
  const exp = baseDelayMs * 2 ** Math.max(0, attempt);
  const jitter = crypto.randomInt(0, 80);
  return Math.min(MAX_RETRY_DELAY_MS, exp + jitter);
}

function isTransientFetchError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (typeof err === "object" && err !== null && "name" in err) {
    const name = String((err as { name: unknown }).name);
    return name === "TimeoutError" || name === "AbortError";
  }
  return false;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  options: {
    maxRetries?: number;
    timeoutMs?: number;
    baseDelayMs?: number;
    fetchImpl?: typeof fetch;
    sleepFn?: (ms: number) => Promise<void>;
  } = {}
): Promise<Response> {
  const maxRetries = options.maxRetries ?? 2;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const baseDelayMs = options.baseDelayMs ?? 150;
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleepFn = options.sleepFn ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const requestInit: RequestInit = init.signal
        ? init
        : { ...init, signal: AbortSignal.timeout(timeoutMs) };
      const res = await fetchImpl(url, requestInit);
      if (!RETRYABLE_STATUSES.has(res.status) || attempt === maxRetries) {
        return res;
      }
      const delayMs = computeRetryDelayMs(
        attempt,
        res.headers.get("retry-after"),
        baseDelayMs
      );
      await sleepFn(delayMs);
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries || !isTransientFetchError(err)) {
        throw err;
      }
      const delayMs = computeRetryDelayMs(attempt, null, baseDelayMs);
      await sleepFn(delayMs);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Permintaan jaringan gagal setelah beberapa percobaan.");
}
