import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { uploadSessionRequestSchema } from "@/lib/moments-constants";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";
import { MomentsServiceError, createGuestUploadSession } from "@/server/moments/media-service";
import {
  attachGuestSessionCookie,
  resolveOrCreateGuestSession,
  updateGuestSessionName,
} from "@/server/moments/session-service";

export async function POST(req: NextRequest) {
  try {
    const ip = getSafeClientIp(req);
    const rate = await checkRateLimit(`moments_upload:${ip}`, 40, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, message: "Terlalu banyak permintaan unggah. Coba sebentar lagi." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = (await req.json()) as unknown;
    const parsed = uploadSessionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Data unggahan tidak valid.",
        },
        { status: 422 }
      );
    }

    const session = await resolveOrCreateGuestSession(req);
    let activeGuestName = session.guestName;
    if (parsed.data.guestName !== undefined) {
      activeGuestName = await updateGuestSessionName(session.sessionId, parsed.data.guestName);
    }

    const origin = req.headers.get("origin") || req.nextUrl.origin;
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
