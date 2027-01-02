import { NextRequest, NextResponse } from "next/server";
import { getMomentsDriveFolderId, resolvePublicOrigin } from "@/lib/env";
import { logger } from "@/lib/logger";
import { DRIVE_OAUTH_STATE_COOKIE } from "@/lib/moments-constants";
import { resolveActor } from "@/server/auth/resolve-actor";
import { verifyOAuthState } from "@/server/moments/crypto";
import {
  exchangeDriveOAuthCode,
  fetchGoogleAccountEmail,
  saveDriveConnection,
  verifyDriveFolderWritable,
} from "@/server/moments/google-drive-service";
import { isAuthorizedMomentsHost } from "@/server/moments/host-auth";

const ALLOWED_OAUTH_ERROR_REASONS = new Set([
  "access_denied",
  "invalid_state",
  "state_mismatch",
  "missing_refresh_token",
  "folder_read_only",
  "forbidden_host",
  "connect_failed",
]);

function redirectWithStatus(req: NextRequest, status: "connected" | "error", reason?: string) {
  const url = new URL("/moments", resolvePublicOrigin(req));
  url.searchParams.set("drive", status);
  if (reason) {
    const safeReason = ALLOWED_OAUTH_ERROR_REASONS.has(reason) ? reason : "connect_failed";
    url.searchParams.set("reason", safeReason);
  }
  const res = NextResponse.redirect(url);
  res.cookies.delete(DRIVE_OAUTH_STATE_COOKIE);
  return res;
}

export async function GET(req: NextRequest) {
  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) {
    return redirectWithStatus(
      req,
      "error",
      oauthError === "access_denied" ? "access_denied" : "connect_failed"
    );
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

  const actor = await resolveActor(req);
  if (!actor || actor.email !== state.actorEmail.toLowerCase().trim()) {
    return redirectWithStatus(req, "error", "state_mismatch");
  }

  const isHost = await isAuthorizedMomentsHost(actor.email);
  if (!isHost) {
    return redirectWithStatus(req, "error", "forbidden_host");
  }

  try {
    const tokens = await exchangeDriveOAuthCode(code, resolvePublicOrigin(req));
    if (!tokens.refreshToken) {
      return redirectWithStatus(req, "error", "missing_refresh_token");
    }

    const folderId = getMomentsDriveFolderId();
    const [folder, connectedEmail] = await Promise.all([
      verifyDriveFolderWritable(tokens.accessToken, folderId),
      fetchGoogleAccountEmail(tokens.accessToken),
    ]);
    if (!folder.canAddChildren) {
      return redirectWithStatus(req, "error", "folder_read_only");
    }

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
