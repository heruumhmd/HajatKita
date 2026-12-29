import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { resolveActor } from "@/server/auth/resolve-actor";
import { getHostMomentsSummary } from "@/server/moments/session-service";

export async function GET(req: NextRequest) {
  try {
    const [summary, actor] = await Promise.all([
      getHostMomentsSummary(),
      resolveActor(req),
    ]);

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
