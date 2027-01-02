import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/db";
import { logger } from "@/lib/logger";
import { mediaIdParamSchema } from "@/lib/moments-constants";
import { resolveActor } from "@/server/auth/resolve-actor";
import { fetchDrivePreviewBytes } from "@/server/moments/google-drive-service";
import { isAuthorizedMomentsHost } from "@/server/moments/host-auth";
import { resolveExistingGuestSession } from "@/server/moments/session-service";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";

const SAFE_PREVIEW_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsedId = mediaIdParamSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ success: false, message: "ID media tidak valid." }, { status: 400 });
    }

    const [guestSession, actor] = await Promise.all([
      resolveExistingGuestSession(req),
      resolveActor(req),
    ]);

    if (!guestSession && !actor) {
      return NextResponse.json({ success: false, message: "Akses ditolak." }, { status: 401 });
    }

    const rlKey = guestSession
      ? `moments_prev_sess:${guestSession.sessionId}`
      : `moments_prev_ip:${getSafeClientIp(req)}`;
    const rl = await checkRateLimit(rlKey, 240, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: "Terlalu banyak permintaan pratinjau." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const db = getSql();
    if (!db) throw new Error("DATABASE_URL is not configured");

    const rows = await db`
      SELECT session_id, status, drive_file_id, mime_type
      FROM guest_media_items
      WHERE id = ${parsedId.data}::uuid LIMIT 1
    `;
    if (rows.length === 0 || String(rows[0].status) !== "uploaded") {
      return NextResponse.json({ success: false, message: "Media tidak ditemukan." }, { status: 404 });
    }

    const isOwner = Boolean(guestSession && String(rows[0].session_id) === guestSession.sessionId);
    const isHost = !isOwner && actor ? await isAuthorizedMomentsHost(actor.email) : false;
    if (!isOwner && !isHost) {
      return NextResponse.json({ success: false, message: "Akses ditolak." }, { status: 403 });
    }

    const driveFileId = rows[0].drive_file_id ? String(rows[0].drive_file_id) : "";
    const mimeType = String(rows[0].mime_type || "image/jpeg");
    if (!driveFileId) {
      return NextResponse.json({ success: false, message: "File belum tersedia." }, { status: 404 });
    }

    const preview = await fetchDrivePreviewBytes(driveFileId, mimeType);
    if (!preview) {
      return NextResponse.json({ success: false, message: "Pratinjau belum tersedia." }, { status: 404 });
    }

    const safeContentType = SAFE_PREVIEW_MIMES.has(preview.contentType)
      ? preview.contentType
      : "image/jpeg";

    return new NextResponse(new Uint8Array(preview.bytes), {
      status: 200,
      headers: {
        "Content-Type": safeContentType,
        "Cache-Control": "private, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    logger.error("Failed to fetch media preview", err);
    return NextResponse.json({ success: false, message: "Gagal memuat pratinjau." }, { status: 500 });
  }
}
