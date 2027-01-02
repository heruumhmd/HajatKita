import { getSql } from "@/db";
import { findWeddingForEmail } from "@/db/find-wedding";
import { getEnvironmentDriveConnectionId } from "@/server/moments/crypto";

const LEGACY_DRIVE_CONNECTION_ID = "default";

function getConfiguredHostAllowlist(): string[] | null {
  const raw = process.env.MOMENTS_HOST_EMAILS?.trim();
  if (!raw) return null;
  const list = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? list : null;
}

async function getDriveConnectedOwnerEmail(): Promise<string | null> {
  const db = getSql();
  if (!db) return null;

  const envId = getEnvironmentDriveConnectionId();
  const rows = await db`
    SELECT id, connected_by_email
    FROM drive_connections
    WHERE id IN (${envId}, ${LEGACY_DRIVE_CONNECTION_ID})
      AND connected_by_email IS NOT NULL
      AND connected_by_email != ''
  `;
  if (rows.length === 0) return null;

  const envRow = rows.find((r) => String(r.id) === envId) ?? rows[0];
  const email = String(envRow?.connected_by_email || "").toLowerCase().trim();
  return email || null;
}

/**
 * Authorizes whether an authenticated actor can administer the Moments gallery and Drive link.
 * - If MOMENTS_HOST_EMAILS is configured, strictly enforces that allowlist.
 * - Otherwise, once a host connects Google Drive, restricts admin access to that host
 *   and their currently paired partner in weddings.
 */
export async function isAuthorizedMomentsHost(actorEmail: string): Promise<boolean> {
  const cleanEmail = actorEmail.toLowerCase().trim();
  if (!cleanEmail) return false;

  const allowlist = getConfiguredHostAllowlist();
  if (allowlist) {
    return allowlist.includes(cleanEmail);
  }

  const ownerEmail = await getDriveConnectedOwnerEmail();
  if (!ownerEmail) {
    return true;
  }
  if (cleanEmail === ownerEmail) {
    return true;
  }

  const ownerWedding = await findWeddingForEmail(ownerEmail);
  if (!ownerWedding || !ownerWedding.is_partner_connected) {
    return false;
  }

  const primary = String(ownerWedding.primary_user_email || "").toLowerCase().trim();
  const partner = String(
    ownerWedding.partner_user_email || ownerWedding.partner_email || ""
  )
    .toLowerCase()
    .trim();

  return cleanEmail === primary || cleanEmail === partner;
}
