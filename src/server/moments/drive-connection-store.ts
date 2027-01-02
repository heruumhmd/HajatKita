import { getSql } from "@/db";
import { getMomentsDriveFolderId } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  decryptSecret,
  encryptSecret,
  getEnvironmentDriveConnectionId,
} from "@/server/moments/crypto";
import { fetchWithRetry } from "@/server/moments/drive-http";
import { isTestDriveModeEnabled } from "@/server/moments/drive-mock-store";
import { clearDrivePreviewCache } from "@/server/moments/drive-preview-cache";

export const LEGACY_DRIVE_CONNECTION_ID = "default";
const DB_CONNECTION_CACHE_TTL_MS = 60 * 1000;

export interface UsableDriveRow {
  id: string;
  folderId: string;
  folderName: string | null;
  connectedEmail: string | null;
  refreshToken: string;
  updatedAt: string | null;
}

export const globalForDrive = globalThis as typeof globalThis & {
  __hajatDriveAccessTokenCache?: {
    token: string;
    folderId: string;
    expiresAt: number;
    sourceKey: string;
  };
  __hajatDriveDbConnCache?: {
    row: UsableDriveRow | null;
    hasUnreadableRow: boolean;
    expiresAt: number;
    envId: string;
  };
  __hajatDriveTokenRefreshInFlight?: Map<
    string,
    Promise<{ accessToken: string; folderId: string }>
  >;
};

export function invalidateDriveCaches(): void {
  globalForDrive.__hajatDriveAccessTokenCache = undefined;
  globalForDrive.__hajatDriveDbConnCache = undefined;
  globalForDrive.__hajatDriveTokenRefreshInFlight?.clear();
  clearDrivePreviewCache();
}

export async function findUsableDbDriveConnection(bypassCache = false): Promise<{
  row: UsableDriveRow | null;
  hasUnreadableRow: boolean;
}> {
  const db = getSql();
  if (!db) return { row: null, hasUnreadableRow: false };

  const envId = getEnvironmentDriveConnectionId();
  const cached = globalForDrive.__hajatDriveDbConnCache;
  if (!bypassCache && cached && cached.envId === envId && cached.expiresAt > Date.now()) {
    return { row: cached.row, hasUnreadableRow: cached.hasUnreadableRow };
  }

  const rows = await db`
    SELECT id, folder_id, folder_name, connected_email, encrypted_refresh_token, updated_at
    FROM drive_connections
    WHERE id IN (${envId}, ${LEGACY_DRIVE_CONNECTION_ID})
  `;
  if (rows.length === 0) {
    globalForDrive.__hajatDriveDbConnCache = {
      row: null,
      hasUnreadableRow: false,
      expiresAt: Date.now() + DB_CONNECTION_CACHE_TTL_MS,
      envId,
    };
    return { row: null, hasUnreadableRow: false };
  }

  const sorted = [...rows].sort(
    (a, b) => (String(a.id) === envId ? 0 : 1) - (String(b.id) === envId ? 0 : 1)
  );
  const defaultFolder = getMomentsDriveFolderId();
  for (const candidate of sorted) {
    try {
      const refreshToken = decryptSecret(String(candidate.encrypted_refresh_token || ""));
      const row: UsableDriveRow = {
        id: String(candidate.id),
        folderId: String(candidate.folder_id || defaultFolder),
        folderName: candidate.folder_name ? String(candidate.folder_name) : null,
        connectedEmail: candidate.connected_email ? String(candidate.connected_email) : null,
        refreshToken,
        updatedAt: candidate.updated_at
          ? new Date(String(candidate.updated_at)).toISOString()
          : null,
      };
      globalForDrive.__hajatDriveDbConnCache = {
        row,
        hasUnreadableRow: false,
        expiresAt: Date.now() + DB_CONNECTION_CACHE_TTL_MS,
        envId,
      };
      return { row, hasUnreadableRow: false };
    } catch {
      // Encrypted under a different AUTH_SECRET (e.g. localhost vs production)
    }
  }

  globalForDrive.__hajatDriveDbConnCache = {
    row: null,
    hasUnreadableRow: true,
    expiresAt: Date.now() + DB_CONNECTION_CACHE_TTL_MS,
    envId,
  };
  return { row: null, hasUnreadableRow: true };
}

export async function saveDriveConnection(params: {
  folderId: string;
  folderName: string | null;
  connectedEmail: string | null;
  refreshToken: string;
  connectedByEmail: string;
}): Promise<void> {
  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");
  const encrypted = encryptSecret(params.refreshToken);
  const connectionId = getEnvironmentDriveConnectionId();
  await db`
    INSERT INTO drive_connections (
      id, folder_id, folder_name, connected_email, encrypted_refresh_token, connected_by_email, updated_at
    ) VALUES (
      ${connectionId},
      ${params.folderId},
      ${params.folderName},
      ${params.connectedEmail},
      ${encrypted},
      ${params.connectedByEmail},
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      folder_id = EXCLUDED.folder_id,
      folder_name = EXCLUDED.folder_name,
      connected_email = EXCLUDED.connected_email,
      encrypted_refresh_token = EXCLUDED.encrypted_refresh_token,
      connected_by_email = EXCLUDED.connected_by_email,
      updated_at = NOW()
  `;
  invalidateDriveCaches();
}

async function revokeRefreshTokenBestEffort(refreshToken: string): Promise<void> {
  if (!refreshToken || isTestDriveModeEnabled()) return;
  try {
    await fetchWithRetry(
      "https://oauth2.googleapis.com/revoke",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: refreshToken }).toString(),
      },
      { maxRetries: 0, timeoutMs: 5_000 }
    );
  } catch {
    logger.warn("Best-effort Google OAuth token revocation failed");
  }
}

export async function disconnectDriveConnection(): Promise<void> {
  const { row } = await findUsableDbDriveConnection(true);
  if (row?.refreshToken) {
    await revokeRefreshTokenBestEffort(row.refreshToken);
  }

  const db = getSql();
  if (db) {
    const connectionId = getEnvironmentDriveConnectionId();
    await db`DELETE FROM drive_connections WHERE id = ${connectionId}`;
    const legacy = await db`
      SELECT encrypted_refresh_token FROM drive_connections WHERE id = ${LEGACY_DRIVE_CONNECTION_ID} LIMIT 1
    `;
    if (legacy.length > 0) {
      try {
        decryptSecret(String(legacy[0].encrypted_refresh_token || ""));
        await db`DELETE FROM drive_connections WHERE id = ${LEGACY_DRIVE_CONNECTION_ID}`;
      } catch {
        // Leave legacy row owned by a different environment untouched
      }
    }
  }
  invalidateDriveCaches();
}
