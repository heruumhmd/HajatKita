import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { mediaIdParamSchema } from "@/lib/moments-constants";
import { resolveActor } from "@/server/auth/resolve-actor";
import { MomentsServiceError, deleteGuestMedia } from "@/server/moments/media-service";
import { resolveExistingGuestSession } from "@/server/moments/session-service";

export async function DELETE(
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

    const [guestSession, actor] = await Promise.all([
      resolveExistingGuestSession(req),
      resolveActor(req),
    ]);

    if (!guestSession && !actor) {
      return NextResponse.json(
        { success: false, message: "Akses ditolak." },
        { status: 401 }
      );
    }

    const result = await deleteGuestMedia({
      mediaId: parsedId.data,
      guestSessionId: guestSession?.sessionId ?? null,
      isHost: Boolean(actor),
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
    logger.error("Failed to delete guest media", err);
    return NextResponse.json(
      { success: false, message: "Gagal menghapus media." },
      { status: 500 }
    );
  }
}
