import { NextRequest, NextResponse } from "next/server";
import { resolvePublicOrigin } from "@/lib/env";
import { logger } from "@/lib/logger";
import { uploadSessionRequestSchema } from "@/lib/moments-constants";
import { parseJsonBody } from "@/server/moments/drive-http";
import { MomentsServiceError, createGuestUploadSession } from "@/server/moments/media-service";
import {
  attachGuestSessionCookie,
  resolveOrCreateGuestSession,
  updateGuestSessionName,
} from "@/server/moments/session-service";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json(
        { success: false, message: "Format permintaan JSON tidak valid." },
        { status: 400 }
      );
    }

    const parsed = uploadSessionRequestSchema.safeParse(parsedBody.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Data unggahan tidak valid.",
        },
        { status: 422 }
      );
    }

    const ip = getSafeClientIp(req);
    const [ipRate, session] = await Promise.all([
      checkRateLimit(`moments_upload_ip:${ip}`, 3000, 60 * 1000),
      resolveOrCreateGuestSession(req),
    ]);
    if (!ipRate.allowed) {
      return NextResponse.json(
        { success: false, message: "Lalu lintas unggahan sedang tinggi. Coba sebentar lagi." },
        { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSeconds) } }
      );
    }

    const sessionRate = await checkRateLimit(
      `moments_upload_sess:${session.sessionId}`,
      30,
      60 * 1000
    );
    if (!sessionRate.allowed) {
      return NextResponse.json(
        { success: false, message: "Terlalu banyak permintaan unggah. Coba sebentar lagi." },
        { status: 429, headers: { "Retry-After": String(sessionRate.retryAfterSeconds) } }
      );
    }

    let activeGuestName = session.guestName;
    if (parsed.data.guestName !== undefined) {
      const normalizedIncoming = parsed.data.guestName
        ? parsed.data.guestName.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80) || null
        : null;
      if (normalizedIncoming !== session.guestName) {
        activeGuestName = await updateGuestSessionName(session.sessionId, normalizedIncoming);
      }
    }

    const origin = resolvePublicOrigin(req);
    const result = await createGuestUploadSession({
      sessionId: session.sessionId,
      mediaType: parsed.data.mediaType,
      mimeType: parsed.data.mimeType,
      byteSize: parsed.data.byteSize,
      filterPreset: parsed.data.filterPreset,
      guestName: activeGuestName,
      origin,
    });

    const res = NextResponse.json({
      success: true,
      ...result,
    });
    if (session.newCookieToken) {
      attachGuestSessionCookie(res, session.newCookieToken);
    }
    return res;
  } catch (err) {
    if (err instanceof MomentsServiceError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: err.status }
      );
    }
    logger.error("Failed to create moments upload session", err);
    return NextResponse.json(
      { success: false, message: "Gagal menyiapkan sesi unggah foto/video." },
      { status: 500 }
    );
  }
}
