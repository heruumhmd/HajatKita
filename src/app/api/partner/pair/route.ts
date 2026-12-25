import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSql, type DbRow } from "@/db";
import { findWeddingForEmail } from "@/db/find-wedding";
import { createWorkspaceToken, generateSecureInviteCode } from "@/lib/auth-token";
import { isHttpsRuntime } from "@/lib/env";
import { pairSchema } from "@/lib/validation";
import { resolveActor } from "@/server/auth/resolve-actor";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";
import { buildWeddingDto, formatUserRow } from "@/server/wedding/couple-mapper";

function parsePlanJson(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getSafeClientIp(req);
    const rl = await checkRateLimit(`partner-pair:${clientIp}`, 5, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Terlalu banyak percobaan memasangkan kode. Silakan tunggu 1 menit untuk mencoba kembali.",
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const actor = await resolveActor(req);
    if (!actor) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    const cleanUserEmail = actor.email;

    const rawBody = await req.json().catch(() => ({}));
    const parsed = pairSchema.safeParse(rawBody);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join(", ");
      return NextResponse.json(
        { success: false, message: msg || "Kode pasangan wajib diisi" },
        { status: 400 }
      );
    }

    const { inviteCode, userName, userAvatarCardId } = parsed.data;
    const db = getSql();
    if (!db) {
      return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
    }

    const cleanCode = inviteCode.trim().toUpperCase();
    const targetWeddings = await db`
      SELECT * FROM weddings WHERE UPPER(invite_code) = ${cleanCode} LIMIT 1
    `;
    if (!targetWeddings || targetWeddings.length === 0) {
      return NextResponse.json(
        { success: false, message: "Kode pasangan tidak ditemukan. Pastikan kode yang dimasukkan sudah tepat." },
        { status: 404 }
      );
    }

    let targetWedding = targetWeddings[0];
    const targetOwnerEmail = String(targetWedding.primary_user_email || "").toLowerCase().trim();

    if (cleanUserEmail === targetOwnerEmail) {
      return NextResponse.json(
        { success: false, message: "Ini adalah kode pasangan milik Anda sendiri. Bagikan kode ini ke pasangan Anda." },
        { status: 400 }
      );
    }

    if (targetOwnerEmail) {
      const ownerWedding = await findWeddingForEmail(targetOwnerEmail);
      if (ownerWedding) targetWedding = ownerWedding;
    }

    const existingPartnerEmail = String(
      targetWedding.partner_user_email || targetWedding.partner_email || ""
    ).toLowerCase().trim();

    // Already paired with this exact user
    if (targetWedding.is_partner_connected && existingPartnerEmail === cleanUserEmail) {
      const r1 = targetOwnerEmail
        ? await db`SELECT * FROM users WHERE LOWER(email) = ${targetOwnerEmail} LIMIT 1`
        : [];
      const r2 = await db`SELECT * FROM users WHERE LOWER(email) = ${cleanUserEmail} LIMIT 1`;
      const weddingDto = buildWeddingDto(targetWedding, cleanUserEmail, r1[0] || null, r2[0] || null, true);
      const tokenVersion = Number(r2[0]?.token_version ?? actor.tokenVersion ?? 0);
      const pairToken = createWorkspaceToken(cleanUserEmail, weddingDto.id, 30, tokenVersion);

      const response = NextResponse.json({
        success: true,
        message: "Anda sudah terhubung di workspace pernikahan ini.",
        isRestoredFromSamePartner: false,
        version: weddingDto.version,
        wedding: weddingDto,
        user: r2[0] ? formatUserRow(r2[0]) : null,
        planData: parsePlanJson(targetWedding.plan_data),
      });
      response.cookies.set("hajat_workspace_token", pairToken, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: isHttpsRuntime(),
        maxAge: 30 * 24 * 60 * 60,
      });
      return response;
    }

    // Prevent joining user from abandoning another active wedding
    const userActiveWedding = await findWeddingForEmail(cleanUserEmail);
    if (
      userActiveWedding &&
      userActiveWedding.is_partner_connected &&
      userActiveWedding.id !== targetWedding.id
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Anda sudah terhubung dengan pasangan lain. Harap batalkan hubungan sebelumnya terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    // Prevent hijacking an already-paired workspace
    if (
      targetWedding.is_partner_connected &&
      existingPartnerEmail &&
      existingPartnerEmail !== cleanUserEmail
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Workspace pernikahan ini sudah terhubung dengan pasangan lain.",
        },
        { status: 400 }
      );
    }

    // Check couple_history between the two users
    const historyRows = targetOwnerEmail
      ? await db`
          SELECT * FROM couple_history
          WHERE (LOWER(user1_email) = ${cleanUserEmail} AND LOWER(user2_email) = ${targetOwnerEmail})
             OR (LOWER(user1_email) = ${targetOwnerEmail} AND LOWER(user2_email) = ${cleanUserEmail})
          ORDER BY updated_at DESC, id ASC LIMIT 1
        `
      : [];

    let coupleRecord: DbRow | null = null;
    let historicalWedding: DbRow | null = null;
    if (historyRows.length > 0) {
      coupleRecord = historyRows[0];
      const preservedRows = await db`
        SELECT * FROM weddings WHERE id = ${coupleRecord.wedding_id}::uuid LIMIT 1
      `;
      if (preservedRows.length > 0) {
        const hw = preservedRows[0];
        const hwPartner = String(hw.partner_user_email || hw.partner_email || "").toLowerCase().trim();
        const hwPrimary = String(hw.primary_user_email || "").toLowerCase().trim();
        if (hw.is_partner_connected && hwPartner && hwPartner !== cleanUserEmail && hwPrimary !== cleanUserEmail) {
          return NextResponse.json(
            { success: false, message: "Workspace lama sedang aktif dengan pasangan lain." },
            { status: 409 }
          );
        }
        historicalWedding = hw;
      }
    }

    const rOwner = targetOwnerEmail
      ? await db`SELECT * FROM users WHERE LOWER(email) = ${targetOwnerEmail} LIMIT 1`
      : [];
    const targetOwnerRow = rOwner[0] || null;

    const resolvedOwnerRole: "GROOM" | "BRIDE" =
      targetOwnerRow?.role === "BRIDE" ? "BRIDE" : "GROOM";
    const effectiveUser2Role: "GROOM" | "BRIDE" = resolvedOwnerRole === "GROOM" ? "BRIDE" : "GROOM";
    const effectiveUser2Avatar =
      userAvatarCardId || (effectiveUser2Role === "GROOM" ? "soga-kawung" : "champagne-melati");
    const effectiveUser2Name =
      userName || (effectiveUser2Role === "GROOM" ? "Calon Suami" : "Calon Istri");

    const upsertedJoiner = await db`
      INSERT INTO users (name, nickname, email, avatar_card_id, role, updated_at)
      VALUES (
        ${effectiveUser2Name},
        ${effectiveUser2Name.split(" ")[0] || "Saya"},
        ${cleanUserEmail},
        ${effectiveUser2Avatar},
        ${effectiveUser2Role},
        NOW()
      )
      ON CONFLICT (email) DO UPDATE SET
        name = CASE
          WHEN EXCLUDED.name IN ('Calon Suami', 'Calon Istri', 'Calon Pengantin', 'Saya')
            AND users.name IS NOT NULL AND users.name != ''
          THEN users.name
          ELSE COALESCE(NULLIF(EXCLUDED.name, ''), users.name)
        END,
        avatar_card_id = COALESCE(NULLIF(${userAvatarCardId || null}, ''), users.avatar_card_id),
        role = ${effectiveUser2Role},
        updated_at = NOW()
      RETURNING *
    `;
    const joinerRow = upsertedJoiner[0] || null;
    const tokenVersion = Number(joinerRow?.token_version ?? actor.tokenVersion ?? 0);

    let activeWeddingId = String(targetWedding.id);
    if (historicalWedding) {
      // Scenario 1: Same couple reconnecting -> restore preserved shared wedding atomically
      activeWeddingId = String(historicalWedding.id);
      const safePrimary = String(historicalWedding.primary_user_email || targetOwnerEmail || "").toLowerCase().trim();
      const safePartner = safePrimary === cleanUserEmail
        ? String(targetOwnerEmail || "").toLowerCase().trim()
        : cleanUserEmail;
      const partnerRow = safePartner === cleanUserEmail ? joinerRow : targetOwnerRow;
      const partnerName = String(partnerRow?.name || effectiveUser2Name);
      const partnerRole = String(partnerRow?.role || effectiveUser2Role);
      const partnerAvatar = String(partnerRow?.avatar_card_id || effectiveUser2Avatar);

      await db.transaction((txn) => [
        coupleRecord
          ? txn`
              UPDATE couple_history
              SET status = 'ACTIVE', unpaired_at = NULL, updated_at = NOW()
              WHERE id = ${coupleRecord.id}::uuid
            `
          : txn`SELECT 1`,
        txn`
          UPDATE weddings SET
            is_partner_connected = TRUE,
            primary_user_email = ${safePrimary || null},
            partner_name = ${partnerName},
            partner_email = ${safePartner},
            partner_user_email = ${safePartner},
            partner_role = ${partnerRole},
            partner_avatar_card_id = ${partnerAvatar},
            version = version + 1,
            updated_at = NOW()
          WHERE id = ${activeWeddingId}::uuid
        `,
      ]);
    } else {
      // Check if targetWedding previously belonged to a DIFFERENT ex-partner
      const exPartnerHistory = await db`
        SELECT id FROM couple_history
        WHERE wedding_id = ${targetWedding.id}::uuid
          AND LOWER(user1_email) != ${cleanUserEmail}
          AND LOWER(user2_email) != ${cleanUserEmail}
        LIMIT 1
      `;

      if (exPartnerHistory.length > 0) {
        // Scenario 2b: Isolate ex-partner data by creating a brand-new clean wedding workspace atomically!
        const newWeddingId = crypto.randomUUID();
        const newInviteCode = generateSecureInviteCode();
        await db.transaction((txn) => [
          txn`
            INSERT INTO weddings (
              id, title, invite_code, groom_name, bride_name,
              is_partner_connected, primary_user_email,
              partner_name, partner_email, partner_user_email, partner_role, partner_avatar_card_id,
              plan_data, version, updated_at
            ) VALUES (
              ${newWeddingId}::uuid,
              'Pernikahan Kita',
              ${newInviteCode},
              ${effectiveUser2Role === "GROOM" ? effectiveUser2Name : String(targetOwnerRow?.name || "")},
              ${effectiveUser2Role === "BRIDE" ? effectiveUser2Name : String(targetOwnerRow?.name || "")},
              TRUE,
              ${targetOwnerEmail || null},
              ${effectiveUser2Name},
              ${cleanUserEmail},
              ${cleanUserEmail},
              ${effectiveUser2Role},
              ${effectiveUser2Avatar},
              '{}',
              0,
              NOW()
            )
          `,
          txn`
            INSERT INTO couple_history (user1_email, user2_email, wedding_id, status, updated_at)
            VALUES (${targetOwnerEmail}, ${cleanUserEmail}, ${newWeddingId}::uuid, 'ACTIVE', NOW())
          `,
        ]);
        activeWeddingId = newWeddingId;
      } else {
        // Scenario 2a: First-time pairing for targetWedding (atomic transaction)
        await db.transaction((txn) => [
          txn`
            UPDATE couple_history
            SET status = 'UNPAIRED', unpaired_at = NOW(), updated_at = NOW()
            WHERE wedding_id = ${activeWeddingId}::uuid AND status = 'ACTIVE'
          `,
          txn`
            INSERT INTO couple_history (user1_email, user2_email, wedding_id, status, updated_at)
            VALUES (${targetOwnerEmail}, ${cleanUserEmail}, ${activeWeddingId}::uuid, 'ACTIVE', NOW())
          `,
          txn`
            UPDATE weddings SET
              is_partner_connected = TRUE,
              partner_name = ${effectiveUser2Name},
              partner_email = ${cleanUserEmail},
              partner_user_email = ${cleanUserEmail},
              partner_role = ${effectiveUser2Role},
              partner_avatar_card_id = ${effectiveUser2Avatar},
              primary_user_email = COALESCE(primary_user_email, ${targetOwnerEmail || null}),
              groom_name = CASE WHEN ${effectiveUser2Role === "GROOM"} THEN ${effectiveUser2Name} ELSE groom_name END,
              bride_name = CASE WHEN ${effectiveUser2Role === "BRIDE"} THEN ${effectiveUser2Name} ELSE bride_name END,
              version = version + 1,
              updated_at = NOW()
            WHERE id = ${activeWeddingId}::uuid
          `,
        ]);
      }
    }

    const updatedRows = await db`SELECT * FROM weddings WHERE id = ${activeWeddingId}::uuid LIMIT 1`;
    const finalWedding = updatedRows[0];
    const weddingDto = buildWeddingDto(finalWedding, cleanUserEmail, targetOwnerRow, joinerRow, true);
    const pairToken = createWorkspaceToken(cleanUserEmail, weddingDto.id, 30, tokenVersion);

    const response = NextResponse.json({
      success: true,
      message: `Selamat! Anda berhasil terhubung dengan ${weddingDto.partnerInfo?.name || "Pasangan Anda"}. Workspace pernikahan kini tersinkron!`,
      isRestoredFromSamePartner: Boolean(historicalWedding),
      version: weddingDto.version,
      wedding: weddingDto,
      user: joinerRow ? formatUserRow(joinerRow) : null,
      planData: parsePlanJson(finalWedding.plan_data),
    });

    response.cookies.set("hajat_workspace_token", pairToken, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRuntime(),
      maxAge: 30 * 24 * 60 * 60,
    });
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}
