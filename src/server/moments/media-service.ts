import crypto from "node:crypto";
import { getSql } from "@/db";
import {
  MAX_DIRECT_FALLBACK_BYTES,
  MAX_GUEST_PHOTOS,
  MAX_GUEST_VIDEOS,
  buildMediaFileName,
  normalizeMimeType,
  type GuestMediaItemDto,
  type GuestQuota,
  type MediaType,
} from "@/lib/moments-constants";
import {
  deleteDriveFile,
  getDriveConnectionStatus,
  initiateDriveResumableUpload,
  uploadDriveMultipartDirect,
  verifyDriveUploadedFile,
} from "@/server/moments/google-drive-service";
import { getGuestQuota, mapMediaRowToDto } from "@/server/moments/session-service";

export class MomentsServiceError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function createGuestUploadSession(params: {
  sessionId: string;
  mediaType: MediaType;
  mimeType: string;
  byteSize: number;
  filterPreset: string;
  guestName: string | null;
  origin: string;
}): Promise<{
  mediaId: string;
  uploadUrl: string;
  uploadMode: "resumable" | "mock";
  fileName: string;
  fallbackDirectUrl: string | null;
  quota: GuestQuota;
}> {
  const driveStatus = await getDriveConnectionStatus();
  if (!driveStatus.connected) {
    throw new MomentsServiceError(
      503,
      "Google Drive acara belum terhubung. Minta host menghubungkan Drive di halaman Momen Tamu."
    );
  }

  const quota = await getGuestQuota(params.sessionId);
  if (params.mediaType === "photo" && quota.photosUsed >= MAX_GUEST_PHOTOS) {
    throw new MomentsServiceError(
      409,
      `Kuota foto penuh (${MAX_GUEST_PHOTOS}/${MAX_GUEST_PHOTOS}). Hapus beberapa foto di Rol Saya untuk memotret lagi.`
    );
  }
  if (params.mediaType === "video" && quota.videosUsed >= MAX_GUEST_VIDEOS) {
    throw new MomentsServiceError(
      409,
      `Kuota video penuh (${MAX_GUEST_VIDEOS}/${MAX_GUEST_VIDEOS}). Hapus beberapa video di Rol Saya untuk merekam lagi.`
    );
  }

  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const cleanMime = normalizeMimeType(params.mimeType);
  const shortId = crypto.randomBytes(3).toString("hex");
  const fileName = buildMediaFileName({
    mediaType: params.mediaType,
    mimeType: cleanMime,
    filterPreset: params.filterPreset,
    guestName: params.guestName,
    shortId,
  });

  const inserted = await db`
    INSERT INTO guest_media_items (
      session_id, media_type, status, file_name, mime_type, byte_size, filter_preset, guest_name
    ) VALUES (
      ${params.sessionId}::uuid,
      ${params.mediaType},
      'pending',
      ${fileName},
      ${cleanMime},
      ${params.byteSize},
      ${params.filterPreset},
      ${params.guestName}
    )
    RETURNING id
  `;
  const mediaId = String(inserted[0].id);

  try {
    const initiated = await initiateDriveResumableUpload({
      mediaId,
      fileName,
      mimeType: cleanMime,
      byteSize: params.byteSize,
      origin: params.origin,
    });

    const nextQuota = await getGuestQuota(params.sessionId);
    return {
      mediaId,
      uploadUrl: initiated.uploadUrl,
      uploadMode: initiated.mode,
      fileName,
      fallbackDirectUrl:
        params.byteSize <= MAX_DIRECT_FALLBACK_BYTES
          ? `/api/moments/media/${mediaId}/direct`
          : null,
      quota: nextQuota,
    };
  } catch (err) {
    await db`DELETE FROM guest_media_items WHERE id = ${mediaId}::uuid AND status = 'pending'`;
    throw err;
  }
}

export async function completeGuestUpload(params: {
  sessionId: string;
  mediaId: string;
  driveFileId: string;
}): Promise<{ item: GuestMediaItemDto; quota: GuestQuota }> {
  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const rows = await db`
    SELECT id, session_id, status FROM guest_media_items WHERE id = ${params.mediaId}::uuid LIMIT 1
  `;
  if (rows.length === 0) {
    throw new MomentsServiceError(404, "Data media tidak ditemukan.");
  }
  if (String(rows[0].session_id) !== params.sessionId) {
    throw new MomentsServiceError(403, "Anda tidak memiliki akses ke media ini.");
  }
  if (String(rows[0].status) === "deleted") {
    throw new MomentsServiceError(409, "Media ini sudah dihapus.");
  }

  const verified = await verifyDriveUploadedFile(params.driveFileId);
  const updated = await db`
    UPDATE guest_media_items
    SET
      status = 'uploaded',
      drive_file_id = ${verified.id},
      drive_web_view_link = ${verified.webViewLink},
      byte_size = CASE WHEN ${verified.size} > 0 THEN ${verified.size} ELSE byte_size END
    WHERE id = ${params.mediaId}::uuid AND session_id = ${params.sessionId}::uuid
    RETURNING id, media_type, file_name, mime_type, byte_size, filter_preset, guest_name,
              drive_file_id, drive_web_view_link, created_at
  `;

  const quota = await getGuestQuota(params.sessionId);
  return {
    item: mapMediaRowToDto(updated[0]),
    quota,
  };
}

export async function handleDirectSmallUpload(params: {
  sessionId: string;
  mediaId: string;
  bytes: Buffer;
  mimeType: string;
}): Promise<{ item: GuestMediaItemDto; quota: GuestQuota }> {
  if (params.bytes.length === 0 || params.bytes.length > MAX_DIRECT_FALLBACK_BYTES) {
    throw new MomentsServiceError(413, "Ukuran file fallback melebihi batas 4 MB.");
  }

  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const rows = await db`
    SELECT id, session_id, status, file_name, mime_type
    FROM guest_media_items
    WHERE id = ${params.mediaId}::uuid LIMIT 1
  `;
  if (rows.length === 0) {
    throw new MomentsServiceError(404, "Data media tidak ditemukan.");
  }
  if (String(rows[0].session_id) !== params.sessionId) {
    throw new MomentsServiceError(403, "Anda tidak memiliki akses ke media ini.");
  }
  if (String(rows[0].status) !== "pending") {
    throw new MomentsServiceError(409, "Sesi unggah sudah selesai atau dibatalkan.");
  }

  const uploaded = await uploadDriveMultipartDirect({
    mediaId: params.mediaId,
    fileName: String(rows[0].file_name),
    mimeType: normalizeMimeType(params.mimeType || String(rows[0].mime_type)),
    bytes: params.bytes,
  });

  const updated = await db`
    UPDATE guest_media_items
    SET
      status = 'uploaded',
      drive_file_id = ${uploaded.id},
      drive_web_view_link = ${uploaded.webViewLink},
      byte_size = ${uploaded.size}
    WHERE id = ${params.mediaId}::uuid AND session_id = ${params.sessionId}::uuid
    RETURNING id, media_type, file_name, mime_type, byte_size, filter_preset, guest_name,
              drive_file_id, drive_web_view_link, created_at
  `;

  const quota = await getGuestQuota(params.sessionId);
  return {
    item: mapMediaRowToDto(updated[0]),
    quota,
  };
}

export async function deleteGuestMedia(params: {
  mediaId: string;
  guestSessionId: string | null;
  isHost: boolean;
}): Promise<{ deletedId: string; quota: GuestQuota | null }> {
  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const rows = await db`
    SELECT id, session_id, status, drive_file_id
    FROM guest_media_items
    WHERE id = ${params.mediaId}::uuid LIMIT 1
  `;
  if (rows.length === 0) {
    throw new MomentsServiceError(404, "Media tidak ditemukan.");
  }

  const row = rows[0];
  const ownerSessionId = String(row.session_id);
  const isOwner = Boolean(params.guestSessionId && ownerSessionId === params.guestSessionId);
  if (!params.isHost && !isOwner) {
    throw new MomentsServiceError(403, "Anda hanya dapat menghapus hasil jepretan milik sendiri.");
  }

  if (String(row.status) !== "deleted") {
    const driveFileId = row.drive_file_id ? String(row.drive_file_id) : null;
    if (driveFileId) {
      await deleteDriveFile(driveFileId);
    }
    await db`
      UPDATE guest_media_items
      SET status = 'deleted', deleted_at = NOW()
      WHERE id = ${params.mediaId}::uuid
    `;
  }

  const quota = params.guestSessionId ? await getGuestQuota(params.guestSessionId) : null;
  return { deletedId: params.mediaId, quota };
}
