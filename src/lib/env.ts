import { z } from "zod";

const isValidDatabaseUrl = (url: string): boolean => {
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    return true;
  }
  if (url.startsWith("pglite://") && process.env.VERCEL !== "1") {
    return true;
  }
  return false;
};

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional().default("development"),
  DATABASE_URL: z
    .string()
    .trim()
    .refine(isValidDatabaseUrl, {
      error: "DATABASE_URL must start with postgres://, postgresql://, or pglite:// (non-Vercel only)",
    })
    .optional(),
  AUTH_SECRET: z.string().trim().min(1, { error: "AUTH_SECRET is required" }).optional(),
  AUTH_URL: z.string().trim().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().trim().url().optional(),
  AUTH_GOOGLE_ID: z.string().trim().optional(),
  AUTH_GOOGLE_SECRET: z.string().trim().optional(),
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
  GOOGLE_DRIVE_FOLDER_ID: z.string().trim().optional(),
  GOOGLE_DRIVE_REFRESH_TOKEN: z.string().trim().optional(),
});

export type ServerEnv = z.infer<typeof envSchema>;

export function validateServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const normalized: Record<string, string | undefined> = {
    NODE_ENV: source.NODE_ENV,
    DATABASE_URL: source.DATABASE_URL || undefined,
    AUTH_SECRET: source.AUTH_SECRET || undefined,
    AUTH_URL: source.AUTH_URL || undefined,
    NEXT_PUBLIC_APP_URL: source.NEXT_PUBLIC_APP_URL || undefined,
    AUTH_GOOGLE_ID: source.AUTH_GOOGLE_ID || undefined,
    AUTH_GOOGLE_SECRET: source.AUTH_GOOGLE_SECRET || undefined,
    GOOGLE_CLIENT_ID: source.GOOGLE_CLIENT_ID || undefined,
    GOOGLE_CLIENT_SECRET: source.GOOGLE_CLIENT_SECRET || undefined,
    GOOGLE_DRIVE_FOLDER_ID: source.GOOGLE_DRIVE_FOLDER_ID || undefined,
    GOOGLE_DRIVE_REFRESH_TOKEN: source.GOOGLE_DRIVE_REFRESH_TOKEN || undefined,
  };

  const parsed = envSchema.safeParse(normalized);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  if (parsed.data.NODE_ENV === "production") {
    const secret = parsed.data.AUTH_SECRET || "";
    if (secret.length < 32) {
      throw new Error("Invalid environment configuration: AUTH_SECRET must be at least 32 characters in production");
    }
  }

  return parsed.data;
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || typeof secret !== "string" || secret.trim().length === 0) {
    throw new Error("AUTH_SECRET environment variable is required");
  }
  return secret;
}

export function getGoogleOAuthCredentials(): { clientId: string; clientSecret: string } {
  return {
    clientId: process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET || "",
  };
}

export function getMomentsDriveFolderId(): string {
  const configured = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  return configured && configured.length > 0
    ? configured
    : "19gTkLralcABCUF8tazlTnr5lGi0cInE3";
}

export function isHttpsRuntime(): boolean {
  return Boolean(
    process.env.VERCEL === "1" ||
    process.env.AUTH_URL?.startsWith("https://") ||
    process.env.NEXTAUTH_URL?.startsWith("https://")
  );
}

const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

function isValidHostHeader(host: string): boolean {
  return host.length > 0 && host.length <= 253 && SAFE_HOST_REGEX.test(host) && !host.includes("..");
}

function getConfiguredCanonicalOrigin(): string | null {
  const configured = process.env.AUTH_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return null;
  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (process.env.NODE_ENV === "production" && !isLocal) {
      return parsed.origin;
    }
  } catch {
    return null;
  }
  return null;
}

export function resolvePublicOrigin(req: {
  headers: { get(name: string): string | null };
  nextUrl: { origin: string };
}): string {
  const canonicalOrigin = getConfiguredCanonicalOrigin();
  if (canonicalOrigin) {
    return canonicalOrigin;
  }

  const isLocalHost = (host: string) =>
    host.startsWith("localhost") || host.startsWith("127.0.0.1");

  const rawForwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const safeForwardedProto =
    rawForwardedProto === "http" || rawForwardedProto === "https" ? rawForwardedProto : undefined;

  const host = req.headers.get("host")?.trim();
  const isLocalRequest = Boolean(host && isLocalHost(host) && process.env.VERCEL !== "1");

  if (!isLocalRequest) {
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    if (forwardedHost && isValidHostHeader(forwardedHost)) {
      const proto = safeForwardedProto || (isLocalHost(forwardedHost) ? "http" : "https");
      return `${proto}://${forwardedHost}`;
    }
  }

  if (host && isValidHostHeader(host)) {
    const proto = safeForwardedProto || (isLocalHost(host) ? "http" : "https");
    return `${proto}://${host}`;
  }

  return req.nextUrl.origin;
}
