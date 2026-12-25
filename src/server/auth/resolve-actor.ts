import { NextRequest } from "next/server";
import { auth } from "@/auth";
import { getSql, type DbRow } from "@/db";
import { verifyWorkspaceToken } from "@/lib/auth-token";

export interface ResolvedActor {
  email: string;
  source: "session" | "token";
  sessionName?: string | null;
  sessionImage?: string | null;
  tokenVersion?: number;
  userRow?: DbRow;
}

/**
 * Resolves the authenticated actor for an API request.
 * Priority:
 * 1. NextAuth session cookie
 * 2. Signed v2 workspace token from HttpOnly cookie or header (NEVER body.token)
 *    with server-side token_version revocation check when DB is available.
 */
export async function resolveActor(req: NextRequest): Promise<ResolvedActor | null> {
  try {
    const session = await auth();
    const sessionEmail = session?.user?.email?.toLowerCase().trim();
    if (sessionEmail) {
      return {
        email: sessionEmail,
        source: "session",
        sessionName: session?.user?.name || null,
        sessionImage: session?.user?.image || null,
      };
    }
  } catch {
    // Non-fatal: session store may be unavailable in isolated API unit tests
  }

  const rawToken =
    req.headers.get("x-hajat-token") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    req.cookies.get("hajat_workspace_token")?.value;

  if (!rawToken) {
    return null;
  }

  const verified = verifyWorkspaceToken(rawToken);
  if (!verified.valid || !verified.email) {
    return null;
  }

  const db = getSql();
  let userRow: DbRow | undefined;
  if (db) {
    try {
      const rows = await db`
        SELECT id, name, nickname, email, image, avatar_card_id, role, phone, bio, token_version, updated_at
        FROM users WHERE LOWER(email) = ${verified.email} LIMIT 1
      `;
      if (rows && rows.length > 0) {
        userRow = rows[0];
        const dbVersion = Number(userRow.token_version ?? 0);
        if (dbVersion !== (verified.tokenVersion ?? 0)) {
          return null;
        }
      }
    } catch {
      return null;
    }
  }

  return {
    email: verified.email,
    source: "token",
    tokenVersion: verified.tokenVersion ?? 0,
    userRow,
  };
}
