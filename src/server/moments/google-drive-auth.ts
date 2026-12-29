import { getSql } from "@/db";
import { getGoogleOAuthCredentials, getMomentsDriveFolderId } from "@/lib/env";
import { logger } from "@/lib/logger";
import type { DriveConnectionStatusDto } from "@/lib/moments-constants";
import { decryptSecret, encryptSecret } from "@/server/moments/crypto";

const DRIVE_CONNECTION_ID = "default";
const ACCESS_TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;

export interface MockDriveFileRecord {
  id: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  folderId: string;
  createdAt: string;
}

const globalForDrive = globalThis as typeof globalThis & {
  __hajatDriveAccessTokenCache?: {
    token: string;
    expiresAt: number;
    sourceKey: string;
  };
  __hajatMockDriveStore?: Map<string, MockDriveFileRecord>;
};

export function isTestDriveModeEnabled(): boolean {
  return process.env.MOMENTS_DRIVE_TEST_MODE === "1" && process.env.VERCEL !== "1";
}

function getMockStore(): Map<string, MockDriveFileRecord> {
  if (!globalForDrive.__hajatMockDriveStore) {
    globalForDrive.__hajatMockDriveStore = new Map();
  }
  return globalForDrive.__hajatMockDriveStore;
}

export function storeMockDriveFile(record: MockDriveFileRecord): void {
  getMockStore().set(record.id, record);
}

export function getMockDriveFile(driveFileId: string): MockDriveFileRecord | undefined {
  return getMockStore().get(driveFileId);
}

export function deleteMockDriveFile(driveFileId: string): void {
  getMockStore().delete(driveFileId);
}

export function getFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}

export function buildDriveOAuthUrl(origin: string, state: string): string {
  const { clientId } = getGoogleOAuthCredentials();
  const redirectUri = `${origin}/api/moments/drive/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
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
  const redirectUri = `${origin}/api/moments/drive/callback`;
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !data.access_token) {
    logger.warn("Drive OAuth token exchange failed", { status: res.status, error: data.error });
    throw new Error(data.error_description || data.error || "Gagal menukar kode OAuth Google.");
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
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error("Folder Google Drive tidak ditemukan atau tidak memiliki akses tulis.");
  }
  const data = (await res.json()) as {
    id?: string;
    name?: string;
    capabilities?: { canAddChildren?: boolean };
  };
  if (!data.id) {
    throw new Error("Respons metadata folder Google Drive tidak lengkap.");
  }
  return {
    id: data.id,
    name: data.name || "Folder Momen Tamu",
    canAddChildren: Boolean(data.capabilities?.canAddChildren),
  };
}

export async function fetchGoogleAccountEmail(accessToken: string): Promise<string | null> {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { email?: string };
  return typeof data.email === "string" ? data.email : null;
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
  await db`
    INSERT INTO drive_connections (
      id, folder_id, folder_name, connected_email, encrypted_refresh_token, connected_by_email, updated_at
    ) VALUES (
      ${DRIVE_CONNECTION_ID},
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
  globalForDrive.__hajatDriveAccessTokenCache = undefined;
}

export async function disconnectDriveConnection(): Promise<void> {
  const db = getSql();
  if (db) {
    await db`DELETE FROM drive_connections WHERE id = ${DRIVE_CONNECTION_ID}`;
  }
  globalForDrive.__hajatDriveAccessTokenCache = undefined;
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

  const db = getSql();
  if (db) {
    const rows = await db`
      SELECT folder_id, folder_name, connected_email, updated_at
      FROM drive_connections WHERE id = ${DRIVE_CONNECTION_ID} LIMIT 1
    `;
    if (rows.length > 0) {
      const row = rows[0];
      const activeFolderId = String(row.folder_id || folderId);
      return {
        connected: true,
        source: "db",
        folderId: activeFolderId,
        folderName: row.folder_name ? String(row.folder_name) : null,
        folderUrl: getFolderUrl(activeFolderId),
        connectedEmail: row.connected_email ? String(row.connected_email) : null,
        updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : null,
        oauthConfigured,
      };
    }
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
  const db = getSql();
  if (db) {
    const rows = await db`
      SELECT folder_id, encrypted_refresh_token, updated_at
      FROM drive_connections WHERE id = ${DRIVE_CONNECTION_ID} LIMIT 1
    `;
    if (rows.length > 0) {
      const encrypted = String(rows[0].encrypted_refresh_token || "");
      const folderId = String(rows[0].folder_id || defaultFolder);
      const sourceKey = `db:${String(rows[0].updated_at || "")}`;
      return { refreshToken: decryptSecret(encrypted), folderId, sourceKey };
    }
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
  const { refreshToken, folderId, sourceKey } = await resolveRefreshTokenAndFolder();
  const cached = globalForDrive.__hajatDriveAccessTokenCache;
  if (
    cached &&
    cached.sourceKey === sourceKey &&
    cached.expiresAt - ACCESS_TOKEN_REFRESH_MARGIN_MS > Date.now()
  ) {
    return { accessToken: cached.token, folderId };
  }

  const { clientId, clientSecret } = getGoogleOAuthCredentials();
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    logger.warn("Failed to refresh Google Drive access token", {
      status: res.status,
      error: data.error,
    });
    throw new Error(
      "Sesi Google Drive kedaluwarsa. Silakan hubungkan ulang Google Drive di halaman Momen Tamu."
    );
  }

  const ttlMs = (typeof data.expires_in === "number" ? data.expires_in : 3600) * 1000;
  globalForDrive.__hajatDriveAccessTokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + ttlMs,
    sourceKey,
  };
  return { accessToken: data.access_token, folderId };
}
