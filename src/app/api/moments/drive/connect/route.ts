import { NextRequest, NextResponse } from "next/server";
import { getGoogleOAuthCredentials, isHttpsRuntime, resolvePublicOrigin } from "@/lib/env";
import { DRIVE_OAUTH_STATE_COOKIE } from "@/lib/moments-constants";
import { resolveActor } from "@/server/auth/resolve-actor";
import { generateOpaqueToken, signOAuthState } from "@/server/moments/crypto";
import { buildDriveOAuthUrl } from "@/server/moments/google-drive-service";
import { isAuthorizedMomentsHost } from "@/server/moments/host-auth";

export async function GET(req: NextRequest) {
  const actor = await resolveActor(req);
  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Silakan login terlebih dahulu untuk menghubungkan Google Drive." },
      { status: 401 }
    );
  }

  const isHost = await isAuthorizedMomentsHost(actor.email);
  if (!isHost) {
    return NextResponse.json(
      { success: false, message: "Akun Anda tidak diizinkan mengubah koneksi Google Drive acara ini." },
      { status: 403 }
    );
  }

  const { clientId, clientSecret } = getGoogleOAuthCredentials();
  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { success: false, message: "Kredensial Google OAuth belum dikonfigurasi di server." },
      { status: 503 }
    );
  }

  const nonce = generateOpaqueToken(16);
  const state = signOAuthState({
    nonce,
    actorEmail: actor.email,
    exp: Date.now() + 10 * 60 * 1000,
  });

  const authUrl = buildDriveOAuthUrl(resolvePublicOrigin(req), state);
  const res = NextResponse.redirect(authUrl);
  res.cookies.set(DRIVE_OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRuntime(),
    path: "/",
    maxAge: 600,
  });
  return res;
}
