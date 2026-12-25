import { getSql, type DbRow } from "@/db";

export interface WeddingFingerprint {
  id: string;
  version: number;
  invite_code: string;
  updated_at: unknown;
  primary_user_email: string | null;
  partner_user_email: string | null;
  partner_email: string | null;
  is_partner_connected: boolean;
}

/**
 * Deterministic Wedding Lookup Helper using index-friendly UNION ALL.
 */
export async function findWeddingForEmail(email: string | null | undefined): Promise<DbRow | null> {
  const db = getSql();
  if (!email || !email.trim() || !db) {
    return null;
  }

  const cleanEmail = email.toLowerCase().trim();

  const historyRows = await db`
    SELECT wedding_id FROM (
      SELECT wedding_id, updated_at, id FROM couple_history
      WHERE LOWER(user1_email) = ${cleanEmail} AND status = 'ACTIVE'
      UNION ALL
      SELECT wedding_id, updated_at, id FROM couple_history
      WHERE LOWER(user2_email) = ${cleanEmail} AND status = 'ACTIVE'
    ) active_links
    ORDER BY updated_at DESC, id ASC LIMIT 1
  `;

  if (historyRows && historyRows.length > 0 && historyRows[0].wedding_id) {
    const wRows = await db`
      SELECT * FROM weddings WHERE id = ${historyRows[0].wedding_id}::uuid LIMIT 1
    `;
    if (wRows && wRows.length > 0) {
      return wRows[0];
    }
  }

  const primaryRows = await db`
    SELECT * FROM weddings
    WHERE LOWER(primary_user_email) = ${cleanEmail}
    ORDER BY updated_at DESC, id ASC LIMIT 1
  `;

  if (primaryRows && primaryRows.length > 0) {
    return primaryRows[0];
  }

  const partnerRows = await db`
    SELECT * FROM weddings
    WHERE (LOWER(partner_user_email) = ${cleanEmail}
       OR LOWER(partner_email) = ${cleanEmail})
      AND (is_partner_connected = TRUE OR is_partner_connected IS NULL)
    ORDER BY updated_at DESC, id ASC LIMIT 1
  `;

  if (partnerRows && partnerRows.length > 0) {
    return partnerRows[0];
  }

  return null;
}

/**
 * Lightweight wedding metadata lookup omitting bulky plan_data TEXT column.
 * Used for ETag / 304 Not Modified polling checks.
 */
export async function findWeddingFingerprintForEmail(
  email: string | null | undefined
): Promise<WeddingFingerprint | null> {
  const db = getSql();
  if (!email || !email.trim() || !db) {
    return null;
  }

  const cleanEmail = email.toLowerCase().trim();

  const historyRows = await db`
    SELECT wedding_id FROM (
      SELECT wedding_id, updated_at, id FROM couple_history
      WHERE LOWER(user1_email) = ${cleanEmail} AND status = 'ACTIVE'
      UNION ALL
      SELECT wedding_id, updated_at, id FROM couple_history
      WHERE LOWER(user2_email) = ${cleanEmail} AND status = 'ACTIVE'
    ) active_links
    ORDER BY updated_at DESC, id ASC LIMIT 1
  `;

  if (historyRows && historyRows.length > 0 && historyRows[0].wedding_id) {
    const wRows = await db`
      SELECT id, version, invite_code, updated_at, primary_user_email, partner_user_email, partner_email, is_partner_connected
      FROM weddings WHERE id = ${historyRows[0].wedding_id}::uuid LIMIT 1
    `;
    if (wRows && wRows.length > 0) {
      return toFingerprint(wRows[0]);
    }
  }

  const primaryRows = await db`
    SELECT id, version, invite_code, updated_at, primary_user_email, partner_user_email, partner_email, is_partner_connected
    FROM weddings
    WHERE LOWER(primary_user_email) = ${cleanEmail}
    ORDER BY updated_at DESC, id ASC LIMIT 1
  `;

  if (primaryRows && primaryRows.length > 0) {
    return toFingerprint(primaryRows[0]);
  }

  const partnerRows = await db`
    SELECT id, version, invite_code, updated_at, primary_user_email, partner_user_email, partner_email, is_partner_connected
    FROM weddings
    WHERE (LOWER(partner_user_email) = ${cleanEmail}
       OR LOWER(partner_email) = ${cleanEmail})
      AND (is_partner_connected = TRUE OR is_partner_connected IS NULL)
    ORDER BY updated_at DESC, id ASC LIMIT 1
  `;

  if (partnerRows && partnerRows.length > 0) {
    return toFingerprint(partnerRows[0]);
  }

  return null;
}

function toFingerprint(row: DbRow): WeddingFingerprint {
  return {
    id: String(row.id || ""),
    version: Number(row.version ?? 0),
    invite_code: String(row.invite_code || ""),
    updated_at: row.updated_at,
    primary_user_email: row.primary_user_email ? String(row.primary_user_email).toLowerCase().trim() : null,
    partner_user_email: row.partner_user_email ? String(row.partner_user_email).toLowerCase().trim() : null,
    partner_email: row.partner_email ? String(row.partner_email).toLowerCase().trim() : null,
    is_partner_connected: Boolean(row.is_partner_connected),
  };
}
