import { NextRequest, NextResponse } from "next/server";
import { getSql, type DbRow } from "@/db";
import { isHttpsRuntime } from "@/lib/env";
import {
  GUEST_SESSION_COOKIE,
  MAX_GUEST_PHOTOS,
  MAX_GUEST_VIDEOS,
  PENDING_UPLOAD_TTL_MINUTES,
  type GuestMediaItemDto,
  type GuestQuota,
  type HostMomentsSummaryResponse,
  type MediaType,
} from "@/lib/moments-constants";
import { generateOpaqueToken, hashSessionToken } from "@/server/moments/crypto";
import { getDriveConnectionStatus } from "@/server/moments/google-drive-service";

export interface ResolvedGuestSession {
  sessionId: string;
  guestName: string | null;
  newCookieToken?: string;
}

export function mapMediaRowToDto(row: DbRow): GuestMediaItemDto {
  const id = String(row.id);
  const mediaType = row.media_type === "video" ? "video" : "photo";
  return {
    id,
    mediaType,
    fileName: String(row.file_name || ""),
    mimeType: String(row.mime_type || "image/jpeg"),
    byteSize: Number(row.byte_size ?? 0),
    filterPreset: String(row.filter_preset || "asli"),
    guestName: row.guest_name ? String(row.guest_name) : null,
    driveFileId: row.drive_file_id ? String(row.drive_file_id) : null,
    driveWebViewLink: row.drive_web_view_link ? String(row.drive_web_view_link) : null,
    previewUrl: `/api/moments/media/${id}/preview`,
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  };
}

export async function resolveExistingGuestSession(
  req: NextRequest
): Promise<ResolvedGuestSession | null> {
  const rawToken = req.cookies.get(GUEST_SESSION_COOKIE)?.value;
  if (!rawToken || rawToken.length < 16) return null;

  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const sessionHash = hashSessionToken(rawToken);
  const rows = await db`
    SELECT id, guest_name FROM guest_camera_sessions WHERE session_hash = ${sessionHash} LIMIT 1
  `;
  if (rows.length === 0) return null;

  return {
    sessionId: String(rows[0].id),
    guestName: rows[0].guest_name ? String(rows[0].guest_name) : null,
  };
}

export async function resolveOrCreateGuestSession(
  req: NextRequest
): Promise<ResolvedGuestSession> {
  const existing = await resolveExistingGuestSession(req);
  if (existing) {
    const db = getSql();
    if (db) {
      await db`
        UPDATE guest_camera_sessions
        SET last_seen_at = NOW()
        WHERE id = ${existing.sessionId}::uuid
          AND last_seen_at < NOW() - INTERVAL '1 minute'
      `;
    }
    return existing;
  }

  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const newToken = generateOpaqueToken(32);
  const sessionHash = hashSessionToken(newToken);
  const rows = await db`
    INSERT INTO guest_camera_sessions (session_hash, last_seen_at)
    VALUES (${sessionHash}, NOW())
    RETURNING id, guest_name
  `;
  return {
    sessionId: String(rows[0].id),
    guestName: null,
    newCookieToken: newToken,
  };
}

export function attachGuestSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(GUEST_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRuntime(),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function updateGuestSessionName(
  sessionId: string,
  guestName: string | null
): Promise<string | null> {
  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");
  const cleaned = guestName
    ? guestName.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80)
    : "";
  const normalized = cleaned.length > 0 ? cleaned : null;
  await db`
    UPDATE guest_camera_sessions
    SET guest_name = ${normalized}, last_seen_at = NOW()
    WHERE id = ${sessionId}::uuid
  `;
  return normalized;
}

export async function getGuestQuota(sessionId: string): Promise<GuestQuota> {
  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const ttlCutoffIso = new Date(Date.now() - PENDING_UPLOAD_TTL_MINUTES * 60 * 1000).toISOString();
  const rows = await db`
    SELECT media_type, COUNT(*)::int AS cnt
    FROM guest_media_items
    WHERE session_id = ${sessionId}::uuid
      AND (
        status = 'uploaded'
        OR (status = 'pending' AND created_at > ${ttlCutoffIso}::timestamptz)
      )
    GROUP BY media_type
  `;

  let photosUsed = 0;
  let videosUsed = 0;
  for (const row of rows) {
    const type = String(row.media_type) as MediaType;
    if (type === "photo") photosUsed = Number(row.cnt ?? 0);
    if (type === "video") videosUsed = Number(row.cnt ?? 0);
  }

  return {
    photosUsed,
    photosLimit: MAX_GUEST_PHOTOS,
    videosUsed,
    videosLimit: MAX_GUEST_VIDEOS,
  };
}

export async function listGuestMedia(sessionId: string): Promise<GuestMediaItemDto[]> {
  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const rows = await db`
    SELECT id, media_type, file_name, mime_type, byte_size, filter_preset, guest_name,
           drive_file_id, drive_web_view_link, created_at
    FROM guest_media_items
    WHERE session_id = ${sessionId}::uuid AND status = 'uploaded'
    ORDER BY created_at DESC
    LIMIT 120
  `;
  return rows.map(mapMediaRowToDto);
}

export async function getHostMomentsSummary(
  includeItems = true
): Promise<HostMomentsSummaryResponse> {
  const db = getSql();
  if (!db) throw new Error("DATABASE_URL is not configured");

  const [drive, statRows, itemRows] = await Promise.all([
    getDriveConnectionStatus(),
    db`
      SELECT
        COALESCE(SUM(CASE WHEN media_type = 'photo' THEN 1 ELSE 0 END), 0)::int AS total_photos,
        COALESCE(SUM(CASE WHEN media_type = 'video' THEN 1 ELSE 0 END), 0)::int AS total_videos,
        COUNT(DISTINCT session_id)::int AS active_guests
      FROM guest_media_items
      WHERE status = 'uploaded'
    `,
    includeItems
      ? db`
          SELECT id, media_type, file_name, mime_type, byte_size, filter_preset, guest_name,
                 drive_file_id, drive_web_view_link, created_at
          FROM guest_media_items
          WHERE status = 'uploaded'
          ORDER BY created_at DESC
          LIMIT 120
        `
      : Promise.resolve([]),
  ]);

  const s = statRows[0];
  return {
    drive,
    stats: {
      totalPhotos: Number(s?.total_photos ?? 0),
      totalVideos: Number(s?.total_videos ?? 0),
      activeGuests: Number(s?.active_guests ?? 0),
    },
    items: itemRows.map(mapMediaRowToDto),
  };
}
