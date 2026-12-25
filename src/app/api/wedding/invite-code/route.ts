import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/db";
import { findWeddingForEmail } from "@/db/find-wedding";
import { generateSecureInviteCode } from "@/lib/auth-token";
import { resolveActor } from "@/server/auth/resolve-actor";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getSafeClientIp(req);
    const rl = await checkRateLimit(`invite-code:${ip}`, 10, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, message: "Terlalu banyak permintaan. Silakan tunggu sebentar." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const actor = await resolveActor(req);
    if (!actor) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const db = getSql();
    if (!db) {
      return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
    }

    const existing = await findWeddingForEmail(actor.email);
    if (!existing) {
      return NextResponse.json({ success: false, message: "Workspace tidak ditemukan" }, { status: 404 });
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const nextCode = generateSecureInviteCode();
      try {
        const rows = await db`
          UPDATE weddings SET
            invite_code = ${nextCode},
            version = version + 1,
            updated_at = NOW()
          WHERE id = ${existing.id}::uuid
            AND (
              LOWER(primary_user_email) = ${actor.email}
              OR (
                is_partner_connected = TRUE
                AND (
                  LOWER(partner_user_email) = ${actor.email}
                  OR LOWER(partner_email) = ${actor.email}
                )
              )
            )
          RETURNING id, invite_code, version
        `;
        if (rows.length === 0) {
          return NextResponse.json(
            { success: false, message: "Akses workspace berubah. Silakan muat ulang halaman." },
            { status: 409 }
          );
        }
        if (rows.length > 0) {
          return NextResponse.json({
            success: true,
            inviteCode: String(rows[0].invite_code),
            version: Number(rows[0].version ?? 0),
          });
        }
      } catch (err) {
        const e =
          typeof err === "object" && err !== null
            ? (err as { code?: unknown; cause?: { code?: unknown } })
            : {};
        const code = String(e.code || e.cause?.code || "");
        if (code === "23505") continue;
        throw err;
      }
    }

    return NextResponse.json(
      { success: false, message: "Gagal membuat kode undangan baru." },
      { status: 500 }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}
