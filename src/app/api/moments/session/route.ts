import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { updateGuestNameSchema } from "@/lib/moments-constants";
import { parseJsonBody } from "@/server/moments/drive-http";
import { getDriveConnectionStatus } from "@/server/moments/google-drive-service";
import {
  attachGuestSessionCookie,
  getGuestQuota,
  listGuestMedia,
  resolveOrCreateGuestSession,
  updateGuestSessionName,
} from "@/server/moments/session-service";

export async function GET(req: NextRequest) {
  try {
    const session = await resolveOrCreateGuestSession(req);
    const [quota, items, drive] = await Promise.all([
      getGuestQuota(session.sessionId),
      listGuestMedia(session.sessionId),
      getDriveConnectionStatus(),
    ]);

    const res = NextResponse.json({
      success: true,
      sessionId: session.sessionId,
      guestName: session.guestName,
      quota,
      driveReady: drive.connected,
      folderUrl: drive.folderUrl,
      items,
    });
    if (session.newCookieToken) {
      attachGuestSessionCookie(res, session.newCookieToken);
    }
    return res;
  } catch (err) {
    logger.error("Failed to load moments guest session", err);
    return NextResponse.json(
      { success: false, message: "Gagal memuat sesi kamera tamu." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json(
        { success: false, message: "Format permintaan JSON tidak valid." },
        { status: 400 }
      );
    }
    const parsed = updateGuestNameSchema.safeParse(parsedBody.data);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Nama tamu tidak valid (maksimal 80 karakter)." },
        { status: 422 }
      );
    }
    const session = await resolveOrCreateGuestSession(req);
    const guestName = await updateGuestSessionName(session.sessionId, parsed.data.guestName);
    const res = NextResponse.json({ success: true, guestName });
    if (session.newCookieToken) {
      attachGuestSessionCookie(res, session.newCookieToken);
    }
    return res;
  } catch (err) {
    logger.error("Failed to update guest name", err);
    return NextResponse.json(
      { success: false, message: "Gagal menyimpan nama tamu." },
      { status: 500 }
    );
  }
}
