import crypto from "node:crypto";
import { getAuthSecret } from "@/lib/env";

function deriveAesKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`hajatkita:drive-token:v1:${getAuthSecret()}`)
    .digest();
}

export function getEnvironmentDriveConnectionId(): string {
  const hash = crypto
    .createHash("sha256")
    .update(`hajatkita:drive-env:v1:${getAuthSecret()}`)
    .digest("hex")
    .slice(0, 16);
  return `env_${hash}`;
}

export function encryptSecret(plaintext: string): string {
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid encrypted secret format");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Incomplete encrypted secret payload");
  }
  const key = deriveAesKey();
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export interface OAuthStatePayload {
  nonce: string;
  actorEmail: string;
  exp: number;
}

export function signOAuthState(payload: OAuthStatePayload): string {
  const secret = getAuthSecret();
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(raw: string): OAuthStatePayload | null {
  if (!raw || typeof raw !== "string") return null;
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sigB64] = parts;
  if (!encoded || !sigB64) return null;
  try {
    const secret = getAuthSecret();
    const expected = crypto.createHmac("sha256", secret).update(encoded).digest();
    const provided = Buffer.from(sigB64, "base64url");
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<OAuthStatePayload>;
    if (
      typeof parsed.nonce !== "string" ||
      typeof parsed.actorEmail !== "string" ||
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp) ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return {
      nonce: parsed.nonce,
      actorEmail: parsed.actorEmail,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
