import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { completeUploadSchema, mediaIdParamSchema } from "@/lib/moments-constants";
import { parseJsonBody } from "@/server/moments/drive-http";
import { MomentsServiceError, completeGuestUpload } from "@/server/moments/media-service";
import { resolveExistingGuestSession } from "@/server/moments/session-service";
import { checkRateLimit } from "@/server/rate-limit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsedId = mediaIdParamSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, message: "ID media tidak valid." },
        { status: 400 }
      );
    }

    const session = await resolveExistingGuestSession(req);
    if (!session) {
      return NextResponse.json(
        { success: false, message: "Sesi kamera tamu tidak ditemukan." },
        { status: 401 }
      );
    }

    const rl = await checkRateLimit(`moments_comp_sess:${session.sessionId}`, 60, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: "Terlalu banyak permintaan konfirmasi unggah." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json(
        { success: false, message: "Format permintaan JSON tidak valid." },
        { status: 400 }
      );
    }
    const parsed = completeUploadSchema.safeParse(parsedBody.data);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Data tidak valid." },
        { status: 422 }
      );
    }

    const result = await completeGuestUpload({
      sessionId: session.sessionId,
      mediaId: parsedId.data,
      driveFileId: parsed.data.driveFileId,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err) {
    if (err instanceof MomentsServiceError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: err.status }
      );
    }
    logger.error("Failed to complete guest upload", err);
    return NextResponse.json(
      { success: false, message: "Gagal memverifikasi unggahan Google Drive." },
      { status: 500 }
    );
  }
}
