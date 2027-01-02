import { getSql } from "@/db";
import { getGoogleOAuthCredentials, getMomentsDriveFolderId } from "@/lib/env";
import { logger } from "@/lib/logger";
import type { DriveConnectionStatusDto } from "@/lib/moments-constants";
import {
  decryptSecret,
  encryptSecret,
  getEnvironmentDriveConnectionId,
} from "@/server/moments/crypto";
import { coalesceInFlight, fetchWithRetry, safeParseJson } from "@/server/moments/drive-http";
import { clearDrivePreviewCache } from "@/server/moments/drive-preview-cache";
import {
  deleteMockDriveFile,
  getMockDriveFile,
  isTestDriveModeEnabled,
  resetMockDriveStoreForTests,
  storeMockDriveFile,
  type MockDriveFileRecord,
} from "@/server/moments/drive-mock-store";

export {
  deleteMockDriveFile,
  getMockDriveFile,
  isTestDriveModeEnabled,
  resetMockDriveStoreForTests,
  storeMockDriveFile,
  type MockDriveFileRecord,
};

const LEGACY_DRIVE_CONNECTION_ID = "default";
const ACCESS_TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const DB_CONNECTION_CACHE_TTL_MS = 60 * 1000;

interface UsableDriveRow {
  id: string;
  folderId: string;
  folderName: string | null;
  connectedEmail: string | null;
  refreshToken: string;
  updatedAt: string | null;
}

const globalForDrive = globalThis as typeof globalThis & {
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

function getRefreshInFlightMap(): Map<
  string,
  Promise<{ accessToken: string; folderId: string }>
> {
  if (!globalForDrive.__hajatDriveTokenRefreshInFlight) {
    globalForDrive.__hajatDriveTokenRefreshInFlight = new Map();
  }
  return globalForDrive.__hajatDriveTokenRefreshInFlight;
}

function invalidateDriveCaches(): void {
  globalForDrive.__hajatDriveAccessTokenCache = undefined;
  globalForDrive.__hajatDriveDbConnCache = undefined;
  globalForDrive.__hajatDriveTokenRefreshInFlight?.clear();
  clearDrivePreviewCache();
}

export function resetDriveAuthCacheForTests(): void {
  invalidateDriveCaches();
}

async function findUsableDbDriveConnection(bypassCache = false): Promise<{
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

  const sorted = [...rows].sort((a, b) =>
    (String(a.id) === envId ? 0 : 1) - (String(b.id) === envId ? 0 : 1)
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

export function getFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}

export function buildDriveOAuthUrl(origin: string, state: string): string {
  const { clientId } = getGoogleOAuthCredentials();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${origin}/api/moments/drive/callback`,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/userinfo.email",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeDriveOAuthCode(
  code: string,
  origin: string
): Promise<{ accessToken: string; refreshToken: string | null; expiresIn: number }> {
  const { clientId, clientSecret } = getGoogleOAuthCredentials();
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: `${origin}/api/moments/drive/callback`,
    grant_type: "authorization_code",
  });

  const res = await fetchWithRetry(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    },
    { maxRetries: 1, timeoutMs: 12_000 }
  );
  const data = await safeParseJson<{
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  }>(res);
  if (!res.ok || !data?.access_token) {
    logger.warn("Drive OAuth token exchange failed", { status: res.status, error: data?.error });
    throw new Error(data?.error_description || data?.error || "Gagal menukar kode OAuth Google.");
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresIn: typeof data.expires_in === "number" ? data.expires_in : 3600,
  };
}

export async function verifyDriveFolderWritable(
  accessToken: string,
  folderId: string
): Promise<{ id: string; name: string; canAddChildren: boolean }> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,capabilities(canAddChildren)&supportsAllDrives=true`;
  const res = await fetchWithRetry(
    url,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { maxRetries: 1, timeoutMs: 12_000 }
  );
  if (!res.ok) {
    throw new Error("Folder Google Drive tidak ditemukan atau tidak memiliki akses tulis.");
  }
  const data = await safeParseJson<{
    id?: string;
    name?: string;
    capabilities?: { canAddChildren?: boolean };
  }>(res);
  if (!data?.id) {
    throw new Error("Respons metadata folder Google Drive tidak lengkap.");
  }
  return {
    id: data.id,
    name: data.name || "Folder Momen Tamu",
    canAddChildren: Boolean(data.capabilities?.canAddChildren),
  };
}

export async function fetchGoogleAccountEmail(accessToken: string): Promise<string | null> {
  const res = await fetchWithRetry(
    "https://www.googleapis.com/oauth2/v2/userinfo",
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { maxRetries: 1, timeoutMs: 12_000 }
  );
  if (!res.ok) return null;
  const data = await safeParseJson<{ email?: string }>(res);
  return typeof data?.email === "string" ? data.email : null;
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

export async function getDriveConnectionStatus(): Promise<DriveConnectionStatusDto> {
  const folderId = getMomentsDriveFolderId();
  const folderUrl = getFolderUrl(folderId);
  const { clientId, clientSecret } = getGoogleOAuthCredentials();
  const oauthConfigured = Boolean(clientId && clientSecret);

  if (isTestDriveModeEnabled()) {
    return {
      connected: true,
      source: "test",
      folderId,
      folderName: "Momen Tamu (Test Mode)",
      folderUrl,
      connectedEmail: "test-mode@local",
      updatedAt: new Date().toISOString(),
      oauthConfigured,
    };
  }

  const { row, hasUnreadableRow } = await findUsableDbDriveConnection();
  if (row) {
    return {
      connected: true,
      source: "db",
      folderId: row.folderId,
      folderName: row.folderName,
      folderUrl: getFolderUrl(row.folderId),
      connectedEmail: row.connectedEmail,
      updatedAt: row.updatedAt,
      oauthConfigured,
    };
  }

  if (process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim()) {
    return {
      connected: true,
      source: "env",
      folderId,
      folderName: "Folder Momen Tamu",
      folderUrl,
      connectedEmail: null,
      updatedAt: null,
      oauthConfigured,
    };
  }

  return {
    connected: false,
    needsReconnect: hasUnreadableRow,
    source: "none",
    folderId,
    folderName: null,
    folderUrl,
    connectedEmail: null,
    updatedAt: null,
    oauthConfigured,
  };
}

async function resolveRefreshTokenAndFolder(): Promise<{
  refreshToken: string;
  folderId: string;
  sourceKey: string;
}> {
  const defaultFolder = getMomentsDriveFolderId();
  const { row } = await findUsableDbDriveConnection();
  if (row) {
    return {
      refreshToken: row.refreshToken,
      folderId: row.folderId,
      sourceKey: `db:${row.id}:${row.updatedAt || ""}`,
    };
  }
  const envToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim();
  if (envToken) {
    return { refreshToken: envToken, folderId: defaultFolder, sourceKey: "env" };
  }
  throw new Error("Google Drive belum terhubung. Silakan hubungkan di halaman Momen Tamu.");
}

export async function getValidDriveAccessToken(): Promise<{
  accessToken: string;
  folderId: string;
}> {
  const cachedToken = globalForDrive.__hajatDriveAccessTokenCache;
  if (cachedToken && cachedToken.expiresAt - ACCESS_TOKEN_REFRESH_MARGIN_MS > Date.now()) {
    return { accessToken: cachedToken.token, folderId: cachedToken.folderId };
  }

  const { refreshToken, folderId, sourceKey } = await resolveRefreshTokenAndFolder();
  return coalesceInFlight(getRefreshInFlightMap(), sourceKey, async () => {
    const rechecked = globalForDrive.__hajatDriveAccessTokenCache;
    if (
      rechecked &&
      rechecked.sourceKey === sourceKey &&
      rechecked.expiresAt - ACCESS_TOKEN_REFRESH_MARGIN_MS > Date.now()
    ) {
      return { accessToken: rechecked.token, folderId };
    }

    const { clientId, clientSecret } = getGoogleOAuthCredentials();
    const res = await fetchWithRetry(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }).toString(),
      },
      { maxRetries: 2, timeoutMs: 12_000 }
    );
    const data = await safeParseJson<{
      access_token?: string;
      expires_in?: number;
      error?: string;
    }>(res);
    if (!res.ok || !data?.access_token) {
      logger.warn("Failed to refresh Google Drive access token", {
        status: res.status,
        error: data?.error,
      });
      throw new Error(
        "Sesi Google Drive kedaluwarsa. Silakan hubungkan ulang Google Drive di halaman Momen Tamu."
      );
    }

    const ttlMs = (typeof data.expires_in === "number" ? data.expires_in : 3600) * 1000;
    globalForDrive.__hajatDriveAccessTokenCache = {
      token: data.access_token,
      folderId,
      expiresAt: Date.now() + ttlMs,
      sourceKey,
    };
    return { accessToken: data.access_token, folderId };
  });
}
