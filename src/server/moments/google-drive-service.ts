import crypto from "node:crypto";
import { getMomentsDriveFolderId } from "@/lib/env";
import { logger } from "@/lib/logger";
import { fetchWithRetry } from "@/server/moments/drive-http";
import {
  deleteMockDriveFile,
  getMockDriveFile,
  isTestDriveModeEnabled,
  storeMockDriveFile,
} from "@/server/moments/drive-mock-store";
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
  const data = (await res.json()) as {
    id?: string;
    size?: string;
    webViewLink?: string;
  };
  if (!res.ok || !data.id) {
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
  driveFileId: string
): Promise<{ id: string; webViewLink: string; size: number }> {
  if (isTestDriveModeEnabled()) {
    const item = getMockDriveFile(driveFileId);
    if (!item) {
      throw new Error("File uji tidak ditemukan.");
    }
    return {
      id: item.id,
      webViewLink: `https://drive.google.com/file/d/${item.id}/view`,
      size: item.bytes.length,
    };
  }

  const { accessToken, folderId } = await getValidDriveAccessToken();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?fields=id,name,size,parents,webViewLink,trashed&supportsAllDrives=true`;
  const res = await fetchWithRetry(
    url,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { maxRetries: 2, timeoutMs: 12_000 }
  );
  if (!res.ok) {
    throw new Error("File tidak ditemukan di Google Drive.");
  }
  const data = (await res.json()) as {
    id?: string;
    size?: string;
    parents?: string[];
    webViewLink?: string;
    trashed?: boolean;
  };
  if (!data.id || data.trashed) {
    throw new Error("File Google Drive tidak valid atau sudah dihapus.");
  }
  if (Array.isArray(data.parents) && !data.parents.includes(folderId)) {
    throw new Error("File bukan berada di folder acara yang diizinkan.");
  }
  return {
    id: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
    size: Number(data.size || 0),
  };
}

const MAX_THUMB_CACHE_ENTRIES = 60;
const thumbCache = new Map<string, { bytes: Buffer; contentType: string }>();

export async function deleteDriveFile(driveFileId: string): Promise<void> {
  thumbCache.delete(driveFileId);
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
    return { bytes: item.bytes, contentType: item.mimeType };
  }

  const cached = thumbCache.get(driveFileId);
  if (cached) {
    thumbCache.delete(driveFileId);
    thumbCache.set(driveFileId, cached);
    return cached;
  }

  const { accessToken } = await getValidDriveAccessToken();
  const metaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?fields=thumbnailLink,size&supportsAllDrives=true`;
  const metaRes = await fetchWithRetry(
    metaUrl,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { maxRetries: 1, timeoutMs: 15_000 }
  );
  let fileSize = 0;
  if (metaRes.ok) {
    const meta = (await metaRes.json()) as { thumbnailLink?: string; size?: string };
    fileSize = Number(meta.size || 0);
    if (meta.thumbnailLink) {
      const sizedThumbUrl = meta.thumbnailLink.replace(/=s\d+$/, "=s480");
      const thumbRes = await fetchWithRetry(
        sizedThumbUrl,
        { headers: { Authorization: `Bearer ${accessToken}` } },
        { maxRetries: 1, timeoutMs: 15_000 }
      );
      if (thumbRes.ok) {
        const result = {
          bytes: Buffer.from(await thumbRes.arrayBuffer()),
          contentType: thumbRes.headers.get("content-type") || "image/jpeg",
        };
        if (thumbCache.size >= MAX_THUMB_CACHE_ENTRIES) {
          const oldestKey = thumbCache.keys().next().value;
          if (oldestKey) thumbCache.delete(oldestKey);
        }
        thumbCache.set(driveFileId, result);
        return result;
      }
    }
  }

  if (mimeType.startsWith("video/")) {
    return null;
  }

  // Fallback to direct media bytes only when under Vercel's 4MB safe threshold
  if (fileSize > 4 * 1024 * 1024) {
    return null;
  }

  const mediaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media&supportsAllDrives=true`;
  const mediaRes = await fetchWithRetry(
    mediaUrl,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    { maxRetries: 1, timeoutMs: 15_000 }
  );
  if (!mediaRes.ok) return null;
  return {
    bytes: Buffer.from(await mediaRes.arrayBuffer()),
    contentType: mediaRes.headers.get("content-type") || mimeType || "image/jpeg",
  };
}
