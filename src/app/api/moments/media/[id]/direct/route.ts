import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { MAX_DIRECT_FALLBACK_BYTES, mediaIdParamSchema } from "@/lib/moments-constants";
import { MomentsServiceError, handleDirectSmallUpload } from "@/server/moments/media-service";
import { resolveExistingGuestSession } from "@/server/moments/session-service";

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

    const contentLength = Number(req.headers.get("content-length") || "0");
    if (contentLength > MAX_DIRECT_FALLBACK_BYTES) {
      return NextResponse.json(
        { success: false, message: "Ukuran file fallback melebihi 4 MB." },
        { status: 413 }
      );
    }

    const arrayBuffer = await req.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);
    const mimeType = req.headers.get("content-type") || "image/jpeg";

    const result = await handleDirectSmallUpload({
      sessionId: session.sessionId,
      mediaId: parsedId.data,
      bytes,
      mimeType,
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
    logger.error("Failed direct fallback upload", err);
    return NextResponse.json(
      { success: false, message: "Gagal mengunggah file langsung." },
      { status: 500 }
    );
  }
}
