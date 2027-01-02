import crypto from "node:crypto";
import { getSql } from "@/db";
import {
  MAX_DIRECT_FALLBACK_BYTES,
  MAX_GUEST_PHOTOS,
  MAX_GUEST_VIDEOS,
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  PENDING_UPLOAD_TTL_MINUTES,
  buildMediaFileName,
  isAllowedMimeForType,
  normalizeMimeType,
  type GuestMediaItemDto,
  type GuestQuota,
  type MediaType,
} from "@/lib/moments-constants";
import { coalesceInFlight } from "@/server/moments/drive-http";
import {
  deleteDriveFile,
  getDriveConnectionStatus,
  initiateDriveResumableUpload,
  uploadDriveMultipartDirect,
  verifyDriveUploadedFile,
} from "@/server/moments/google-drive-service";
import { getGuestQuota, mapMediaRowToDto } from "@/server/moments/session-service";

const directUploadInFlight = new Map<string, Promise<{ item: GuestMediaItemDto; quota: GuestQuota }>>();

function isUniqueDriveFileViolation(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { code?: unknown; constraint?: unknown; message?: unknown };
  const code = String(e.code || "");
  const msg = String(e.constraint || "") + " " + String(e.message || "");
  return code === "23505" && msg.includes("drive_file_id");
}

export class MomentsServiceError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function isPendingExpired(createdAt: unknown): boolean {
  if (!createdAt) return false;
  const createdMs = new Date(String(createdAt)).getTime();
  if (!Number.isFinite(createdMs)) return false;
  return Date.now() - createdMs > PENDING_UPLOAD_TTL_MINUTES * 60 * 1000;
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

  const quotaLimit = params.mediaType === "photo" ? MAX_GUEST_PHOTOS : MAX_GUEST_VIDEOS;
  const ttlCutoffIso = new Date(Date.now() - PENDING_UPLOAD_TTL_MINUTES * 60 * 1000).toISOString();

  // Lock the guest session row and conditionally insert only when active quota < limit.
  const [lockRows, insertedRows] = await db.transaction((txn) => [
    txn`
      SELECT id FROM guest_camera_sessions WHERE id = ${params.sessionId}::uuid FOR UPDATE
    `,
    txn`
      INSERT INTO guest_media_items (
        session_id, media_type, status, file_name, mime_type, byte_size, filter_preset, guest_name
      )
      SELECT
        ${params.sessionId}::uuid,
        ${params.mediaType}::varchar,
        'pending',
        ${fileName}::varchar,
        ${cleanMime}::varchar,
        ${params.byteSize}::int,
        ${params.filterPreset}::varchar,
        ${params.guestName}::varchar
      WHERE EXISTS (
        SELECT 1 FROM guest_camera_sessions WHERE id = ${params.sessionId}::uuid
      )
      AND (
        SELECT COUNT(*)::int
        FROM guest_media_items
        WHERE session_id = ${params.sessionId}::uuid
          AND media_type = ${params.mediaType}::varchar
          AND (
            status = 'uploaded'
            OR (status = 'pending' AND created_at > ${ttlCutoffIso}::timestamptz)
          )
      ) < ${quotaLimit}::int
      RETURNING id
    `,
  ]);

  if (lockRows.length === 0) {
    throw new MomentsServiceError(401, "Sesi kamera tamu tidak valid.");
  }
  if (insertedRows.length === 0) {
    throw new MomentsServiceError(
      409,
      params.mediaType === "photo"
        ? `Kuota foto penuh (${MAX_GUEST_PHOTOS}/${MAX_GUEST_PHOTOS}). Hapus beberapa foto di Rol Saya untuk memotret lagi.`
        : `Kuota video penuh (${MAX_GUEST_VIDEOS}/${MAX_GUEST_VIDEOS}). Hapus beberapa video di Rol Saya untuk merekam lagi.`
    );
  }
  const mediaId = String(insertedRows[0].id);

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
    SELECT id, session_id, media_type, status, file_name, mime_type, byte_size, filter_preset,
           guest_name, drive_file_id, drive_web_view_link, created_at
    FROM guest_media_items
    WHERE id = ${params.mediaId}::uuid
    LIMIT 1
  `;
  if (rows.length === 0) {
    throw new MomentsServiceError(404, "Data media tidak ditemukan.");
  }
  const row = rows[0];
  if (String(row.session_id) !== params.sessionId) {
    throw new MomentsServiceError(403, "Anda tidak memiliki akses ke media ini.");
  }
  const status = String(row.status);
  if (status === "deleted") {
    throw new MomentsServiceError(409, "Media ini sudah dihapus.");
  }
  if (status === "uploaded") {
    if (String(row.drive_file_id || "") === params.driveFileId) {
      const quota = await getGuestQuota(params.sessionId);
      return { item: mapMediaRowToDto(row), quota };
    }
    throw new MomentsServiceError(409, "Media ini sudah diselesaikan dengan file lain.");
  }
  if (isPendingExpired(row.created_at)) {
    throw new MomentsServiceError(
      410,
      "Sesi unggah sudah kedaluwarsa. Silakan ulangi proses unggah."
    );
  }

  const rowMediaType: MediaType = row.media_type === "video" ? "video" : "photo";
  const maxBytes = rowMediaType === "video" ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES;
  let verified: { id: string; webViewLink: string; size: number };
  try {
    verified = await verifyDriveUploadedFile(params.driveFileId, {
      mediaId: params.mediaId,
      mediaType: rowMediaType,
      maxBytes,
    });
  } catch (err) {
    throw new MomentsServiceError(
      409,
      err instanceof Error ? err.message : "File Google Drive tidak valid."
    );
  }

  const ttlCutoffIso = new Date(Date.now() - PENDING_UPLOAD_TTL_MINUTES * 60 * 1000).toISOString();
  let updated: Record<string, unknown>[];
  try {
    updated = await db`
      UPDATE guest_media_items
      SET
        status = 'uploaded',
        drive_file_id = ${verified.id},
        drive_web_view_link = ${verified.webViewLink},
        byte_size = CASE WHEN ${verified.size} > 0 THEN ${verified.size} ELSE byte_size END
      WHERE id = ${params.mediaId}::uuid
        AND session_id = ${params.sessionId}::uuid
        AND status = 'pending'
        AND created_at > ${ttlCutoffIso}::timestamptz
      RETURNING id, media_type, file_name, mime_type, byte_size, filter_preset, guest_name,
                drive_file_id, drive_web_view_link, created_at
    `;
  } catch (err) {
    if (isUniqueDriveFileViolation(err)) {
      throw new MomentsServiceError(409, "File Drive ini sudah tertaut pada unggahan lain.");
    }
    throw err;
  }

  if (updated.length === 0) {
    const reread = await db`
      SELECT id, status, media_type, file_name, mime_type, byte_size, filter_preset, guest_name,
             drive_file_id, drive_web_view_link, created_at
      FROM guest_media_items
      WHERE id = ${params.mediaId}::uuid AND session_id = ${params.sessionId}::uuid
      LIMIT 1
    `;
    if (
      reread.length > 0 &&
      String(reread[0].status) === "uploaded" &&
      String(reread[0].drive_file_id || "") === params.driveFileId
    ) {
      const quota = await getGuestQuota(params.sessionId);
      return { item: mapMediaRowToDto(reread[0]), quota };
    }
    throw new MomentsServiceError(409, "Status unggahan sudah berubah.");
  }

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
  if (params.bytes.length === 0) {
    throw new MomentsServiceError(400, "File kosong tidak dapat diunggah.");
  }
  if (params.bytes.length > MAX_DIRECT_FALLBACK_BYTES) {
    throw new MomentsServiceError(413, "Ukuran file fallback melebihi batas 4 MB.");
  }

  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const rows = await db`
    SELECT id, session_id, media_type, status, file_name, mime_type, created_at
    FROM guest_media_items
    WHERE id = ${params.mediaId}::uuid
    LIMIT 1
  `;
  if (rows.length === 0) {
    throw new MomentsServiceError(404, "Data media tidak ditemukan.");
  }
  const row = rows[0];
  if (String(row.session_id) !== params.sessionId) {
    throw new MomentsServiceError(403, "Anda tidak memiliki akses ke media ini.");
  }
  if (String(row.status) !== "pending") {
    throw new MomentsServiceError(409, "Sesi unggah sudah selesai atau dibatalkan.");
  }
  if (isPendingExpired(row.created_at)) {
    throw new MomentsServiceError(
      410,
      "Sesi unggah sudah kedaluwarsa. Silakan ulangi proses unggah."
    );
  }

  const rowMediaType: MediaType = row.media_type === "video" ? "video" : "photo";
  const cleanMime = normalizeMimeType(params.mimeType || String(row.mime_type));
  if (!isAllowedMimeForType(cleanMime, rowMediaType)) {
    throw new MomentsServiceError(422, "Format file tidak didukung.");
  }

  return coalesceInFlight(directUploadInFlight, `${params.sessionId}:${params.mediaId}`, async () => {
    const uploaded = await uploadDriveMultipartDirect({
      mediaId: params.mediaId,
      fileName: String(row.file_name),
      mimeType: cleanMime,
      bytes: params.bytes,
    });

    const ttlCutoffIso = new Date(Date.now() - PENDING_UPLOAD_TTL_MINUTES * 60 * 1000).toISOString();
    const updated = await db`
      UPDATE guest_media_items
      SET
        status = 'uploaded',
        drive_file_id = ${uploaded.id},
        drive_web_view_link = ${uploaded.webViewLink},
        byte_size = ${uploaded.size}
      WHERE id = ${params.mediaId}::uuid
        AND session_id = ${params.sessionId}::uuid
        AND status = 'pending'
        AND created_at > ${ttlCutoffIso}::timestamptz
      RETURNING id, media_type, file_name, mime_type, byte_size, filter_preset, guest_name,
                drive_file_id, drive_web_view_link, created_at
    `;
    if (updated.length === 0) {
      await deleteDriveFile(uploaded.id).catch(() => undefined);
      throw new MomentsServiceError(409, "Sesi unggah sudah selesai, dibatalkan, atau kedaluwarsa.");
    }

    const quota = await getGuestQuota(params.sessionId);
    return {
      item: mapMediaRowToDto(updated[0]),
      quota,
    };
  });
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
    WHERE id = ${params.mediaId}::uuid
    LIMIT 1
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
      WHERE id = ${params.mediaId}::uuid AND status != 'deleted'
    `;
  }

  const quota = params.guestSessionId ? await getGuestQuota(params.guestSessionId) : null;
  return { deletedId: params.mediaId, quota };
}
