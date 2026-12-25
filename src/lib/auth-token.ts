import crypto from "crypto";
import { getAuthSecret } from "@/lib/env";

const STRICT_EMAIL_REGEX = /^[^\s@:]+@[^\s@:]+\.[^\s@:]+$/;
const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function isValidTokenEmail(email: string): boolean {
  return STRICT_EMAIL_REGEX.test(email) && !email.includes(":");
}

/**
 * Generates a cryptographically secure, unambiguous invite code (e.g. HAJAT-A2B3C4).
 */
export function generateSecureInviteCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = "HAJAT-";
  for (let i = 0; i < length; i++) {
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return code;
}

export interface TokenVerifyResult {
  valid: boolean;
  email?: string;
  weddingId?: string;
  tokenVersion?: number;
}

/**
 * Creates a v2 canonical JSON HMAC-SHA256 signed workspace token.
 * Format: <base64url(canonicalJson)>.<base64url(hmacSha256)>
 * Immune to delimiter injection (CWE-345) and supports server-side revocation via tokenVersion.
 */
export function createWorkspaceToken(
  email: string,
  weddingId: string,
  ttlDays = 30,
  tokenVersion = 0
): string {
  const secret = getAuthSecret();
  if (typeof email !== "string") {
    throw new Error("Invalid email for workspace token");
  }
  const cleanEmail = email.toLowerCase().trim();
  if (!isValidTokenEmail(cleanEmail)) {
    throw new Error("Invalid email format for workspace token");
  }

  const cleanWeddingId = String(weddingId || "").trim();
  const safeVersion = Number.isInteger(tokenVersion) && tokenVersion >= 0 ? tokenVersion : 0;
  const expiresAt = Date.now() + ttlDays * 24 * 60 * 60 * 1000;

  const canonical = JSON.stringify({
    v: 2,
    email: cleanEmail,
    weddingId: cleanWeddingId,
    tokenVersion: safeVersion,
    exp: expiresAt,
  });

  const payloadB64 = Buffer.from(canonical, "utf8").toString("base64url");
  const sigB64 = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${sigB64}`;
}

/**
 * Verifies a v2 workspace token's HMAC-SHA256 signature, format, and expiration.
 */
export function verifyWorkspaceToken(token: string): TokenVerifyResult {
  if (!token || typeof token !== "string") {
    return { valid: false };
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret || typeof secret !== "string" || secret.trim().length === 0) {
    return { valid: false };
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false };
  }

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return { valid: false };
  }

  try {
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(payloadB64)
      .digest();
    const providedSig = Buffer.from(sigB64, "base64url");

    if (
      providedSig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(providedSig, expectedSig)
    ) {
      return { valid: false };
    }

    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      v?: number;
      email?: unknown;
      weddingId?: unknown;
      tokenVersion?: unknown;
      exp?: unknown;
    };

    if (parsed.v !== 2) {
      return { valid: false };
    }

    if (typeof parsed.email !== "string") {
      return { valid: false };
    }
    const cleanEmail = parsed.email.toLowerCase().trim();
    if (!isValidTokenEmail(cleanEmail)) {
      return { valid: false };
    }

    const exp = Number(parsed.exp);
    if (!Number.isFinite(exp) || Date.now() > exp) {
      return { valid: false };
    }

    const tokenVersion =
      typeof parsed.tokenVersion === "number" && Number.isInteger(parsed.tokenVersion) && parsed.tokenVersion >= 0
        ? parsed.tokenVersion
        : 0;

    return {
      valid: true,
      email: cleanEmail,
      weddingId: typeof parsed.weddingId === "string" ? parsed.weddingId.trim() : "",
      tokenVersion,
    };
  } catch {
    return { valid: false };
  }
}
