import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { signOut } from "@/auth";
import { getSql } from "@/db";
import { isHttpsRuntime } from "@/lib/env";
import { logger } from "@/lib/logger";
import { resolveActor } from "@/server/auth/resolve-actor";

const AUTH_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "authjs.csrf-token",
  "__Host-authjs.csrf-token",
  "authjs.callback-url",
  "__Secure-authjs.callback-url",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.csrf-token",
  "__Host-next-auth.csrf-token",
  "next-auth.callback-url",
  "hajat_workspace_token",
  "hajat_device_credential",
];

export async function POST(req: NextRequest) {
  try {
    // 1. Revoke all previously issued workspace tokens by incrementing token_version in DB
    try {
      const actor = await resolveActor(req);
      const db = getSql();
      if (actor?.email && db) {
        await db`
          UPDATE users
          SET token_version = COALESCE(token_version, 0) + 1,
              updated_at = NOW()
          WHERE LOWER(email) = ${actor.email}
        `;
      }
    } catch (err) {
      logger.warn("Could not revoke token_version in DB during logout", err);
    }

    // 2. Attempt server-side signOut from NextAuth
    try {
      await signOut({ redirect: false });
    } catch {
      // Non-fatal when session already invalidated or invoked in unit tests
    }

    // 3. Delete all known auth cookie variants in cookie store
    try {
      const cookieStore = await cookies();
      for (const name of AUTH_COOKIE_NAMES) {
        try {
          cookieStore.delete(name);
        } catch {
          // Non-fatal in test contexts
        }
      }
    } catch {
      // Non-fatal outside Next.js request context
    }

    const response = NextResponse.json({
      success: true,
      message: "Sesi akun berhasil dihapus sepenuhnya.",
    });

    const secure = isHttpsRuntime();
    for (const name of AUTH_COOKIE_NAMES) {
      response.cookies.set(name, "", {
        path: "/",
        expires: new Date(0),
        maxAge: 0,
        httpOnly: true,
        sameSite: "lax",
        secure,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan pada server saat keluar akun." },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { success: false, message: "Method Not Allowed. Permintaan keluar akun wajib menggunakan metode POST." },
    { status: 405, headers: { Allow: "POST" } }
  );
}
