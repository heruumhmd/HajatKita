import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSql, type DbRow } from "@/db";
import { findWeddingForEmail } from "@/db/find-wedding";
import { officialAdminSteps } from "@/lib/default-templates";
import { resetSchema } from "@/lib/validation";
import { resolveActor } from "@/server/auth/resolve-actor";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";
import { buildWeddingDto } from "@/server/wedding/couple-mapper";

export async function POST(req: NextRequest) {
  try {
    const ip = getSafeClientIp(req);
    const rl = await checkRateLimit(`wedding-reset:${ip}`, 5, 60 * 1000);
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

    const rawBody = await req.json().catch(() => ({}));
    const parsed = resetSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues.map((i) => i.message).join(", ") || "Payload reset tidak valid" },
        { status: 400 }
      );
    }
    const { baseVersion } = parsed.data;

    const existing = await findWeddingForEmail(actor.email);
    if (!existing) {
      return NextResponse.json({ success: true, exists: false, message: "Workspace sudah kosong." });
    }

    const primaryEmail = String(existing.primary_user_email || actor.email).toLowerCase().trim();
    const partnerEmail = Boolean(existing.is_partner_connected)
      ? String(existing.partner_user_email || existing.partner_email || "").toLowerCase().trim()
      : "";

    const lookupEmails = Array.from(new Set([actor.email, primaryEmail, partnerEmail].filter(Boolean)));
    const userRows = await db`
      SELECT * FROM users WHERE LOWER(email) = ANY(${lookupEmails}::text[])
    `;
    const byEmail = new Map<string, DbRow>();
    for (const row of userRows) {
      byEmail.set(String(row.email || "").toLowerCase().trim(), row);
    }

    const actorRow = byEmail.get(actor.email) || actor.userRow || null;
    const actorName = String(actorRow?.name || actor.sessionName || "Pengguna");
    const actorRole = String(actorRow?.role || "GROOM").toUpperCase() === "BRIDE" ? "BRIDE" : "GROOM";
    const user1Row = byEmail.get(primaryEmail) || null;
    const user2Row = partnerEmail ? byEmail.get(partnerEmail) || null : null;

    const now = Date.now();
    const cleanPlanData = {
      resetAt: now,
      savingContributions: [],
      checklist: [],
      seserahan: [],
      postWedding: [],
      guests: [],
      familyQuota: {
        venueCapacity: 500,
        groomQuota: 125,
        brideQuota: 125,
        groomParentsQuota: 125,
        brideParentsQuota: 125,
        costPerPax: 85000,
      },
      rundown: [],
      budgetCategories: [],
      vendors: [],
      alignmentTopics: [],
      adminSteps: officialAdminSteps.map((s) => ({
        ...s,
        requirements: s.requirements.map((r) => ({ ...r, isDone: false })),
      })),
      activityLogs: [
        {
          id: `act-${crypto.randomUUID()}`,
          userName: actorName,
          userRole: actorRole,
          action: "Mengosongkan seluruh data rencana pernikahan",
          actionType: "DELETE",
          module: "WORKSPACE",
          details: "Semua data modul direset permanen di server",
          timeAgo: "Baru saja",
          timestamp: now,
          createdAt: new Date(now).toISOString(),
        },
      ],
      lifeGoals: [],
      deletedItemIds: [],
    };

    const updatedRows =
      typeof baseVersion === "number"
        ? await db`
            UPDATE weddings SET
              target_budget = 0,
              current_savings = 0,
              plan_data = ${JSON.stringify(cleanPlanData)},
              version = version + 1,
              updated_at = NOW()
            WHERE id = ${existing.id}::uuid
              AND version = ${baseVersion}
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
            RETURNING *
          `
        : await db`
            UPDATE weddings SET
              target_budget = 0,
              current_savings = 0,
              plan_data = ${JSON.stringify(cleanPlanData)},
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
            RETURNING *
          `;

    const updatedRow = updatedRows[0];
    if (!updatedRow) {
      return NextResponse.json(
        {
          success: false,
          conflict: true,
          message: "Konflik versi atau akses berubah saat mereset data. Silakan muat ulang halaman.",
        },
        { status: 409 }
      );
    }
    const weddingDto = buildWeddingDto(
      updatedRow,
      actor.email,
      user1Row,
      user2Row,
      Boolean(updatedRow.is_partner_connected)
    );

    return NextResponse.json({
      success: true,
      version: weddingDto.version,
      inviteCode: weddingDto.inviteCode,
      wedding: weddingDto,
      planData: cleanPlanData,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}
