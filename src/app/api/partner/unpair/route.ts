import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/db";
import { findWeddingForEmail } from "@/db/find-wedding";
import { createWorkspaceToken, generateSecureInviteCode } from "@/lib/auth-token";
import { isHttpsRuntime } from "@/lib/env";
import { unpairSchema } from "@/lib/validation";
import { resolveActor } from "@/server/auth/resolve-actor";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";
import { buildWeddingDto, formatUserRow } from "@/server/wedding/couple-mapper";

function parsePlanJson(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "string") return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getSafeClientIp(req);
    const rl = await checkRateLimit(`partner-unpair:${clientIp}`, 10, 60 * 1000);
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
    const cleanUserEmail = actor.email;

    const rawBody = await req.json().catch(() => ({}));
    const parsed = unpairSchema.safeParse(rawBody);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join(", ");
      return NextResponse.json(
        { success: false, message: msg || "Format weddingId tidak valid" },
        { status: 400 }
      );
    }

    const { weddingId } = parsed.data;
    const db = getSql();
    if (!db) {
      return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
    }

    let targetWedding = null;
    if (weddingId) {
      const rows = await db`
        SELECT id, invite_code, primary_user_email, partner_user_email, partner_email, is_partner_connected, version
        FROM weddings WHERE id = ${weddingId}::uuid LIMIT 1
      `;
      if (rows && rows.length > 0) targetWedding = rows[0];
    }
    if (!targetWedding) {
      targetWedding = await findWeddingForEmail(cleanUserEmail);
    }
    if (!targetWedding) {
      return NextResponse.json({
        success: true,
        exists: false,
        message: "Tidak ada koneksi pasangan aktif yang ditemukan.",
      });
    }

    const u1 = String(targetWedding.primary_user_email || "").toLowerCase().trim();
    const u2 = String(targetWedding.partner_user_email || targetWedding.partner_email || "")
      .toLowerCase()
      .trim();
    const isOwner = cleanUserEmail === u1;
    const isPartner = cleanUserEmail === u2;

    if (!isOwner && !isPartner) {
      const historyCheck = await db`
        SELECT id FROM couple_history
        WHERE wedding_id = ${targetWedding.id}::uuid
          AND (LOWER(user1_email) = ${cleanUserEmail} OR LOWER(user2_email) = ${cleanUserEmail})
          AND status = 'ACTIVE'
        LIMIT 1
      `;
      if (!historyCheck || historyCheck.length === 0) {
        return NextResponse.json(
          { success: false, message: "Forbidden: You are not authorized to unpair this wedding" },
          { status: 403 }
        );
      }
    }

    if (!targetWedding.is_partner_connected) {
      return NextResponse.json({
        success: true,
        exists: true,
        message: "Koneksi pasangan pada workspace ini sudah tidak aktif.",
        unpairedWeddingId: targetWedding.id,
        version: Number(targetWedding.version ?? 0),
        inviteCode: isOwner ? String(targetWedding.invite_code || "") : "",
      });
    }

    let updatedOwnerRow: Record<string, unknown> | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      const rotatedInviteCode = generateSecureInviteCode();
      try {
        // Atomic transaction: detach prior archived rows for u1 to avoid idx_weddings_unique_solo_primary,
        // mark active couple_history UNPAIRED, disconnect partner, rotate invite_code, and bump version.
        const txnResults = await db.transaction((txn) => [
          u1
            ? txn`
                UPDATE weddings SET
                  primary_user_email = NULL,
                  updated_at = NOW()
                WHERE id != ${targetWedding.id}::uuid
                  AND LOWER(primary_user_email) = ${u1}
                  AND is_partner_connected = FALSE
                  AND EXISTS (
                    SELECT 1 FROM couple_history ch
                    WHERE ch.wedding_id = weddings.id AND ch.status = 'UNPAIRED'
                  )
              `
            : txn`SELECT 1`,
          txn`
            UPDATE couple_history
            SET status = 'UNPAIRED', unpaired_at = NOW(), updated_at = NOW()
            WHERE wedding_id = ${targetWedding.id}::uuid AND status = 'ACTIVE'
          `,
          txn`
            UPDATE weddings SET
              is_partner_connected = FALSE,
              partner_name = NULL,
              partner_email = NULL,
              partner_user_email = NULL,
              partner_role = NULL,
              partner_avatar_card_id = NULL,
              invite_code = ${rotatedInviteCode},
              version = version + 1,
              updated_at = NOW()
            WHERE id = ${targetWedding.id}::uuid AND is_partner_connected = TRUE
            RETURNING *
          `,
        ]);
        updatedOwnerRow = txnResults[2]?.[0];
        break;
      } catch (err) {
        const pgErr =
          typeof err === "object" && err !== null
            ? (err as { code?: unknown; constraint?: unknown; message?: unknown })
            : {};
        const isInviteCollision =
          String(pgErr.code || "") === "23505" &&
          (String(pgErr.constraint || "").includes("invite_code") ||
            String(pgErr.message || "").includes("invite_code"));
        if (isInviteCollision && attempt < 2) {
          continue;
        }
        throw err;
      }
    }
    const actorUserRows = await db`SELECT * FROM users WHERE LOWER(email) = ${cleanUserEmail} LIMIT 1`;
    const actorUserRow = actorUserRows[0] || null;
    const actorUserDto = actorUserRow ? formatUserRow(actorUserRow) : null;
    const tokenVersion = Number(actorUserRow?.token_version ?? actor.tokenVersion ?? 0);

    const baseMessage =
      "Hubungan pasangan berhasil dibatalkan. Data bersama Anda tetap tersimpan aman di database dan kode undangan telah diperbarui.";

    if (isOwner) {
      let ownerRow = updatedOwnerRow;
      if (!ownerRow) {
        const refreshed = await db`SELECT * FROM weddings WHERE id = ${targetWedding.id}::uuid LIMIT 1`;
        ownerRow = refreshed[0];
      }
      if (ownerRow) {
        const ownerDto = buildWeddingDto(ownerRow, cleanUserEmail, actorUserRow, null, false);
        const token = createWorkspaceToken(cleanUserEmail, ownerDto.id, 30, tokenVersion);
        const res = NextResponse.json({
          success: true,
          exists: true,
          message: baseMessage,
          unpairedWeddingId: targetWedding.id,
          version: ownerDto.version,
          inviteCode: ownerDto.inviteCode,
          wedding: ownerDto,
          planData: parsePlanJson(ownerRow.plan_data),
          user: actorUserDto,
        });
        res.cookies.set("hajat_workspace_token", token, {
          path: "/",
          httpOnly: true,
          sameSite: "lax",
          secure: isHttpsRuntime(),
          maxAge: 30 * 24 * 60 * 60,
        });
        return res;
      }
    }

    // Partner B (joiner): immediately return their own preserved solo workspace (or empty)
    const soloWedding = await findWeddingForEmail(cleanUserEmail);
    if (soloWedding && soloWedding.id !== targetWedding.id) {
      const soloDto = buildWeddingDto(soloWedding, cleanUserEmail, actorUserRow, null, false);
      const token = createWorkspaceToken(cleanUserEmail, soloDto.id, 30, tokenVersion);
      const res = NextResponse.json({
        success: true,
        exists: true,
        message: baseMessage,
        unpairedWeddingId: targetWedding.id,
        version: soloDto.version,
        inviteCode: soloDto.inviteCode,
        wedding: soloDto,
        planData: parsePlanJson(soloWedding.plan_data),
        user: actorUserDto,
      });
      res.cookies.set("hajat_workspace_token", token, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: isHttpsRuntime(),
        maxAge: 30 * 24 * 60 * 60,
      });
      return res;
    }

    const token = createWorkspaceToken(cleanUserEmail, "new", 30, tokenVersion);
    const res = NextResponse.json({
      success: true,
      exists: false,
      message: baseMessage,
      unpairedWeddingId: targetWedding.id,
      version: 0,
      inviteCode: "",
      wedding: null,
      planData: null,
      user: actorUserDto,
    });
    res.cookies.set("hajat_workspace_token", token, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRuntime(),
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}
