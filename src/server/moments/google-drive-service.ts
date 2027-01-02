import crypto from "node:crypto";
import { getMomentsDriveFolderId } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  isAllowedMimeForType,
  normalizeMimeType,
  type MediaType,
} from "@/lib/moments-constants";
import { coalesceInFlight, fetchWithRetry, safeParseJson } from "@/server/moments/drive-http";
import {
  deleteMockDriveFile,
  getMockDriveFile,
  isTestDriveModeEnabled,
  storeMockDriveFile,
} from "@/server/moments/drive-mock-store";
import {
  clearDrivePreviewCache,
  deleteCachedDrivePreview,
  getCachedDrivePreview,
  getPreviewInFlightMap,
  setCachedDrivePreview,
} from "@/server/moments/drive-preview-cache";
import { getValidDriveAccessToken } from "@/server/moments/google-drive-auth";

export {
  buildDriveOAuthUrl,
  disconnectDriveConnection,
  exchangeDriveOAuthCode,
  fetchGoogleAccountEmail,
  getDriveConnectionStatus,
  getFolderUrl,
  getValidDriveAccessToken,
  saveDriveConnection,
  verifyDriveFolderWritable,
} from "@/server/moments/google-drive-auth";
export {
  getMockDriveFile,
  isTestDriveModeEnabled,
  storeMockDriveFile,
  type MockDriveFileRecord,
} from "@/server/moments/drive-mock-store";
export { clearDrivePreviewCache };

const SAFE_PREVIEW_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function isTrustedGoogleThumbUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith(".googleusercontent.com") || host.endsWith(".google.com");
  } catch {
    return false;
  }
}

export async function initiateDriveResumableUpload(params: {
  mediaId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  origin: string;
}): Promise<{ uploadUrl: string; mode: "resumable" | "mock" }> {
  if (isTestDriveModeEnabled()) {
    return {
      uploadUrl: `${params.origin}/api/moments/mock-upload/${params.mediaId}`,
      mode: "mock",
    };
  }

  const { accessToken, folderId } = await getValidDriveAccessToken();
  const res = await fetchWithRetry(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": params.mimeType,
        "X-Upload-Content-Length": String(params.byteSize),
        Origin: params.origin,
      },
      body: JSON.stringify({
        name: params.fileName,
        mimeType: params.mimeType,
        parents: [folderId],
        appProperties: { hajatMediaId: params.mediaId },
      }),
    },
    { maxRetries: 2, timeoutMs: 15_000 }
  );
  const location = res.headers.get("location");
  if (!res.ok || !location) {
    logger.warn("Failed to initiate Drive resumable upload", { status: res.status });
    throw new Error("Gagal menyiapkan sesi unggah ke Google Drive.");
  }
  return { uploadUrl: location, mode: "resumable" };
}

export async function uploadDriveMultipartDirect(params: {
  mediaId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}): Promise<{ id: string; webViewLink: string; size: number }> {
  if (isTestDriveModeEnabled()) {
    const id = `mock_${params.mediaId}`;
    storeMockDriveFile({
      id,
      mediaId: params.mediaId,
      fileName: params.fileName,
      mimeType: params.mimeType,
      bytes: params.bytes,
      folderId: getMomentsDriveFolderId(),
      createdAt: new Date().toISOString(),
    });
    return {
      id,
      webViewLink: `https://drive.google.com/file/d/${id}/view`,
      size: params.bytes.length,
    };
  }

  const { accessToken, folderId } = await getValidDriveAccessToken();
  const boundary = `hajatkita_${crypto.randomBytes(6).toString("hex")}`;
  const metadata = JSON.stringify({
    name: params.fileName,
    mimeType: params.mimeType,
    parents: [folderId],
    appProperties: { hajatMediaId: params.mediaId },
  });
  const partHeader = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
      `--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
    "utf8"
  );
  const partFooter = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const body = Buffer.concat([partHeader, params.bytes, partFooter]);

  const res = await fetchWithRetry(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    },
    { maxRetries: 1, timeoutMs: 25_000 }
  );
  const data = await safeParseJson<{
    id?: string;
    size?: string;
    webViewLink?: string;
  }>(res);
  if (!res.ok || !data?.id) {
    logger.warn("Direct Drive multipart upload failed", { status: res.status });
    throw new Error("Gagal mengunggah file ke Google Drive.");
  }
  return {
    id: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
    size: Number(data.size || params.bytes.length),
  };
}

export async function verifyDriveUploadedFile(
  driveFileId: string,
  expected?: { mediaId?: string; mediaType?: MediaType; maxBytes?: number }
): Promise<{ id: string; webViewLink: string; size: number }> {
  if (isTestDriveModeEnabled()) {
    const item = getMockDriveFile(driveFileId);
    if (!item) {
      throw new Error("File uji tidak ditemukan.");
    }
    if (expected?.mediaId && item.mediaId && item.mediaId !== expected.mediaId) {
      throw new Error("File Drive tidak sesuai dengan sesi unggahan ini.");
    }
    if (expected?.mediaType && !isAllowedMimeForType(normalizeMimeType(item.mimeType), expected.mediaType)) {
      throw new Error("Format file tidak sesuai dengan tipe unggahan.");
    }
    if (expected?.maxBytes && item.bytes.length > expected.maxBytes) {
      throw new Error("Ukuran file melebihi batas yang diizinkan.");
    }
    return {
      id: item.id,
      webViewLink: `https://drive.google.com/file/d/${item.id}/view`,
      size: item.bytes.length,
    };
  }

  const { accessToken, folderId } = await getValidDriveAccessToken();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?fields=id,name,mimeType,size,parents,webViewLink,trashed,appProperties&supportsAllDrives=true`;
  const res = await fetchWithRetry(
    url,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { maxRetries: 2, timeoutMs: 12_000 }
  );
  if (!res.ok) {
    throw new Error("File tidak ditemukan di Google Drive.");
  }
  const data = await safeParseJson<{
    id?: string;
    mimeType?: string;
    size?: string;
    parents?: string[];
    webViewLink?: string;
    trashed?: boolean;
    appProperties?: Record<string, string>;
  }>(res);
  if (!data?.id || data.trashed) {
    throw new Error("File Google Drive tidak valid atau sudah dihapus.");
  }
  // Fail CLOSED when parents is missing or does not match configured event folder
  if (!Array.isArray(data.parents) || !data.parents.includes(folderId)) {
    throw new Error("File bukan berada di folder acara yang diizinkan.");
  }
  if (expected?.mediaId && data.appProperties?.hajatMediaId !== expected.mediaId) {
    throw new Error("File Google Drive tidak terikat dengan sesi unggahan ini.");
  }
  const fileSize = Number(data.size || 0);
  if (expected?.maxBytes && fileSize > expected.maxBytes) {
    throw new Error("Ukuran file melebihi batas maksimal yang diizinkan.");
  }
  if (
    expected?.mediaType &&
    data.mimeType &&
    !isAllowedMimeForType(normalizeMimeType(data.mimeType), expected.mediaType)
  ) {
    throw new Error("Format file tidak sesuai dengan tipe unggahan.");
  }

  return {
    id: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
    size: fileSize,
  };
}

export async function deleteDriveFile(driveFileId: string): Promise<void> {
  deleteCachedDrivePreview(driveFileId);
  if (isTestDriveModeEnabled()) {
    deleteMockDriveFile(driveFileId);
    return;
  }

  const { accessToken } = await getValidDriveAccessToken();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?supportsAllDrives=true`;
  const res = await fetchWithRetry(
    url,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    { maxRetries: 2, timeoutMs: 12_000 }
  );
  if (!res.ok && res.status !== 404) {
    logger.warn("Failed to delete Drive file", { status: res.status });
    throw new Error("Gagal menghapus file dari Google Drive.");
  }
}

export async function fetchDrivePreviewBytes(
  driveFileId: string,
  mimeType: string
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (isTestDriveModeEnabled()) {
    const item = getMockDriveFile(driveFileId);
    if (!item) return null;
    const normalized = normalizeMimeType(item.mimeType);
    const safeType = SAFE_PREVIEW_MIMES.has(normalized) ? normalized : "image/jpeg";
    return { bytes: item.bytes, contentType: safeType };
  }

  const cached = getCachedDrivePreview(driveFileId);
  if (cached) return cached;

  return coalesceInFlight(getPreviewInFlightMap(), driveFileId, async () => {
    const rechecked = getCachedDrivePreview(driveFileId);
    if (rechecked) return rechecked;

    const { accessToken } = await getValidDriveAccessToken();
    const metaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?fields=thumbnailLink,size&supportsAllDrives=true`;
    const metaRes = await fetchWithRetry(
      metaUrl,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      { maxRetries: 1, timeoutMs: 15_000 }
    );
    if (!metaRes.ok) {
      return null;
    }

    const meta = await safeParseJson<{ thumbnailLink?: string; size?: string }>(metaRes);
    const fileSize = Number(meta?.size || 0);

    if (meta?.thumbnailLink && isTrustedGoogleThumbUrl(meta.thumbnailLink)) {
      const sizedThumbUrl = meta.thumbnailLink.replace(/=s\d+$/, "=s480");
      const thumbRes = await fetchWithRetry(
        sizedThumbUrl,
        { headers: { Authorization: `Bearer ${accessToken}` }, redirect: "error" },
        { maxRetries: 1, timeoutMs: 15_000 }
      );
      if (thumbRes.ok) {
        const rawCt = normalizeMimeType(thumbRes.headers.get("content-type") || "image/jpeg");
        const contentType = SAFE_PREVIEW_MIMES.has(rawCt) ? rawCt : "image/jpeg";
        const result = {
          bytes: Buffer.from(await thumbRes.arrayBuffer()),
          contentType,
        };
        setCachedDrivePreview(driveFileId, result);
        return result;
      }
    }

    if (mimeType.startsWith("video/") || fileSize <= 0 || fileSize > 4 * 1024 * 1024) {
      return null;
    }

    const mediaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media&supportsAllDrives=true`;
    const mediaRes = await fetchWithRetry(
      mediaUrl,
      { headers: { Authorization: `Bearer ${accessToken}` }, redirect: "error" },
      { maxRetries: 1, timeoutMs: 15_000 }
    );
    if (!mediaRes.ok) return null;
    const rawCt = normalizeMimeType(mediaRes.headers.get("content-type") || mimeType || "image/jpeg");
    if (!SAFE_PREVIEW_MIMES.has(rawCt)) {
      return null;
    }
    const result = {
      bytes: Buffer.from(await mediaRes.arrayBuffer()),
      contentType: rawCt,
    };
    setCachedDrivePreview(driveFileId, result);
    return result;
  });
}
