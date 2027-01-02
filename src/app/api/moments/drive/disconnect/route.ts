import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { resolveActor } from "@/server/auth/resolve-actor";
import { disconnectDriveConnection } from "@/server/moments/google-drive-service";
import { isAuthorizedMomentsHost } from "@/server/moments/host-auth";

export async function POST(req: NextRequest) {
  const actor = await resolveActor(req);
  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Silakan login terlebih dahulu." },
      { status: 401 }
    );
  }

  const isHost = await isAuthorizedMomentsHost(actor.email);
  if (!isHost) {
    return NextResponse.json(
      { success: false, message: "Akun Anda tidak diizinkan memutuskan koneksi Google Drive acara ini." },
      { status: 403 }
    );
  }

  try {
    await disconnectDriveConnection();
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Failed to disconnect Google Drive", err);
    return NextResponse.json(
      { success: false, message: "Gagal memutuskan koneksi Google Drive." },
      { status: 500 }
    );
  }
}
