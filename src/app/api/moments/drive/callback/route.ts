import { NextRequest, NextResponse } from "next/server";
import { getMomentsDriveFolderId, resolvePublicOrigin } from "@/lib/env";
import { logger } from "@/lib/logger";
import { DRIVE_OAUTH_STATE_COOKIE } from "@/lib/moments-constants";
import { verifyOAuthState } from "@/server/moments/crypto";
import {
  exchangeDriveOAuthCode,
  fetchGoogleAccountEmail,
  saveDriveConnection,
  verifyDriveFolderWritable,
} from "@/server/moments/google-drive-service";

function redirectWithStatus(req: NextRequest, status: "connected" | "error", reason?: string) {
  const url = new URL("/moments", resolvePublicOrigin(req));
  url.searchParams.set("drive", status);
  if (reason) url.searchParams.set("reason", reason);
  const res = NextResponse.redirect(url);
  res.cookies.delete(DRIVE_OAUTH_STATE_COOKIE);
  return res;
}

export async function GET(req: NextRequest) {
  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) {
    return redirectWithStatus(req, "error", oauthError);
  }

  const code = req.nextUrl.searchParams.get("code");
  const rawState = req.nextUrl.searchParams.get("state");
  const cookieNonce = req.cookies.get(DRIVE_OAUTH_STATE_COOKIE)?.value;

  if (!code || !rawState || !cookieNonce) {
    return redirectWithStatus(req, "error", "invalid_state");
  }

  const state = verifyOAuthState(rawState);
  if (!state || state.nonce !== cookieNonce) {
    return redirectWithStatus(req, "error", "state_mismatch");
  }

  try {
    const tokens = await exchangeDriveOAuthCode(code, resolvePublicOrigin(req));
    if (!tokens.refreshToken) {
      return redirectWithStatus(req, "error", "missing_refresh_token");
    }

    const folderId = getMomentsDriveFolderId();
    const folder = await verifyDriveFolderWritable(tokens.accessToken, folderId);
    if (!folder.canAddChildren) {
      return redirectWithStatus(req, "error", "folder_read_only");
    }
    const connectedEmail = await fetchGoogleAccountEmail(tokens.accessToken);

    await saveDriveConnection({
      folderId: folder.id,
      folderName: folder.name,
      connectedEmail,
      refreshToken: tokens.refreshToken,
      connectedByEmail: state.actorEmail,
    });

    return redirectWithStatus(req, "connected");
  } catch (err) {
    logger.error("Google Drive OAuth callback failed", err);
    return redirectWithStatus(req, "error", "connect_failed");
  }
}
