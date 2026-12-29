import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/db";
import { logger } from "@/lib/logger";
import { mediaIdParamSchema } from "@/lib/moments-constants";
import { resolveActor } from "@/server/auth/resolve-actor";
import { fetchDrivePreviewBytes } from "@/server/moments/google-drive-service";
import { resolveExistingGuestSession } from "@/server/moments/session-service";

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
    if (!actor && !isOwner) {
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

    return new NextResponse(new Uint8Array(preview.bytes), {
      status: 200,
      headers: {
        "Content-Type": preview.contentType,
        "Cache-Control": "private, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    logger.error("Failed to fetch media preview", err);
    return NextResponse.json({ success: false, message: "Gagal memuat pratinjau." }, { status: 500 });
  }
}
