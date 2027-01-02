import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { resolveActor } from "@/server/auth/resolve-actor";
import { isAuthorizedMomentsHost } from "@/server/moments/host-auth";
import { getHostMomentsSummary } from "@/server/moments/session-service";

export async function GET(req: NextRequest) {
  try {
    const actor = await resolveActor(req);
    const isHost = actor ? await isAuthorizedMomentsHost(actor.email) : false;
    const summary = await getHostMomentsSummary(Boolean(actor && isHost));

    if (!actor) {
      return NextResponse.json({
        success: true,
        requiresAuth: true,
        drive: {
          ...summary.drive,
          connectedEmail: null,
        },
        stats: summary.stats,
        items: [],
      });
    }

    if (!isHost) {
      return NextResponse.json(
        {
          success: false,
          message: "Akun Anda tidak terdaftar sebagai pengelola Momen Tamu untuk acara ini.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      requiresAuth: false,
      ...summary,
    });
  } catch (err) {
    logger.error("Failed to load host moments summary", err);
    return NextResponse.json(
      { success: false, message: "Gagal memuat ringkasan Momen Tamu." },
      { status: 500 }
    );
  }
}
