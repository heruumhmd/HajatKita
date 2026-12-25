const REDACTED_KEYS = new Set([
  "email",
  "token",
  "cookie",
  "authorization",
  "password",
  "secret",
  "database_url",
  "auth_secret",
]);

function redact(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(redact);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = REDACTED_KEYS.has(k.toLowerCase()) ? "[REDACTED]" : redact(v);
  }
  return out;
}

type LogLevel = "info" | "warn" | "error";

function normalizeContext(context?: unknown): unknown {
  if (context === undefined) return undefined;
  if (context instanceof Error) return { message: context.message, name: context.name };
  return redact(context);
}

function writeLog(level: LogLevel, message: string, context?: unknown): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    msg: message,
    ...(context !== undefined ? { ctx: normalizeContext(context) } : {}),
  };
  const line = JSON.stringify(entry);
  if (typeof process !== "undefined" && process.stderr?.write && (level === "error" || level === "warn")) {
    process.stderr.write(line + "\n");
  } else if (typeof process !== "undefined" && process.stdout?.write) {
    process.stdout.write(line + "\n");
  }
}

export const logger = {
  info: (message: string, context?: unknown) => writeLog("info", message, context),
  warn: (message: string, context?: unknown) => writeLog("warn", message, context),
  error: (message: string, context?: unknown) => writeLog("error", message, context),
};
