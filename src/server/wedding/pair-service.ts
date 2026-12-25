import crypto from "crypto";
import { getSql, type DbRow, type SqlExecutor } from "@/db";
import { findWeddingForEmail } from "@/db/find-wedding";
import { createWorkspaceToken, generateSecureInviteCode } from "@/lib/auth-token";
import type { MergeableRecord, PlanData } from "@/lib/merge-plan-data";
import type { PairInput } from "@/lib/validation";
import {
  computeWorkspaceRichness,
  decidePairingPreview,
  extractScalarFieldsFromRow,
  reconcileWorkspacesForPairing,
  type PairScenario,
} from "@/lib/workspace-reconciler";
import type { ResolvedActor } from "@/server/auth/resolve-actor";
import { buildWeddingDto, formatUserRow } from "@/server/wedding/couple-mapper";

export interface PairServiceResult {
  status: number;
  body: Record<string, unknown>;
  workspaceToken?: string;
}

function parsePlanJson(raw: unknown): PlanData {
  if (!raw || typeof raw !== "string") return {};
  try {
    return JSON.parse(raw) as PlanData;
  } catch {
    return {};
  }
}

async function isPureSoloWedding(db: SqlExecutor, weddingId: string): Promise<boolean> {
  const rows = await db`
    SELECT id FROM couple_history WHERE wedding_id = ${weddingId}::uuid LIMIT 1
  `;
  return !rows || rows.length === 0;
}

function appendPairingActivity(
  plan: PlanData,
  actorName: string,
  actorRole: "GROOM" | "BRIDE",
  action: string,
  details: string
): PlanData {
  const now = Date.now();
  const entry: MergeableRecord = {
    id: `act-${crypto.randomUUID()}`,
    userName: actorName,
    userRole: actorRole,
    action,
    actionType: "STATUS",
    module: "WORKSPACE",
    details,
    timeAgo: "Baru saja",
    timestamp: now,
    createdAt: new Date(now).toISOString(),
  };
  const existingLogs = Array.isArray(plan.activityLogs) ? plan.activityLogs : [];
  return {
    ...plan,
    activityLogs: [entry, ...existingLogs].slice(0, 200),
  };
}

interface PairLookupContext {
  db: SqlExecutor;
  cleanUserEmail: string;
  targetWedding: DbRow;
  targetOwnerEmail: string;
  targetOwnerRow: DbRow | null;
  userActiveWedding: DbRow | null;
  joinerSourceRow: DbRow | null;
  coupleRecord: DbRow | null;
  historicalWedding: DbRow | null;
  scenario: PairScenario;
}

async function resolvePairContext(
  db: SqlExecutor,
  cleanUserEmail: string,
  inviteCode: string
): Promise<{ error?: PairServiceResult; ctx?: PairLookupContext }> {
  const cleanCode = inviteCode.trim().toUpperCase();
  const targetWeddings = await db`
    SELECT * FROM weddings WHERE UPPER(invite_code) = ${cleanCode} LIMIT 1
  `;
  if (!targetWeddings || targetWeddings.length === 0) {
    return {
      error: {
        status: 404,
        body: {
          success: false,
          message: "Kode pasangan tidak ditemukan. Pastikan kode yang dimasukkan sudah tepat.",
        },
      },
    };
  }

  let targetWedding = targetWeddings[0];
  const targetOwnerEmail = String(targetWedding.primary_user_email || "").toLowerCase().trim();

  if (cleanUserEmail === targetOwnerEmail) {
    return {
      error: {
        status: 400,
        body: {
          success: false,
          message: "Ini adalah kode pasangan milik Anda sendiri. Bagikan kode ini ke pasangan Anda.",
        },
      },
    };
  }

  if (targetOwnerEmail) {
    const ownerWedding = await findWeddingForEmail(targetOwnerEmail);
    if (ownerWedding) targetWedding = ownerWedding;
  }

  const existingPartnerEmail = String(
    targetWedding.partner_user_email || targetWedding.partner_email || ""
  )
    .toLowerCase()
    .trim();

  const rOwner = targetOwnerEmail
    ? await db`SELECT * FROM users WHERE LOWER(email) = ${targetOwnerEmail} LIMIT 1`
    : [];
  const targetOwnerRow = rOwner[0] || null;

  if (targetWedding.is_partner_connected && existingPartnerEmail === cleanUserEmail) {
    return {
      ctx: {
        db,
        cleanUserEmail,
        targetWedding,
        targetOwnerEmail,
        targetOwnerRow,
        userActiveWedding: null,
        joinerSourceRow: null,
        coupleRecord: null,
        historicalWedding: null,
        scenario: "ALREADY_CONNECTED",
      },
    };
  }

  const userActiveWedding = await findWeddingForEmail(cleanUserEmail);
  if (
    userActiveWedding &&
    userActiveWedding.is_partner_connected &&
    userActiveWedding.id !== targetWedding.id
  ) {
    return {
      error: {
        status: 400,
        body: {
          success: false,
          message:
            "Anda sudah terhubung dengan pasangan lain. Harap batalkan hubungan sebelumnya terlebih dahulu.",
        },
      },
    };
  }

  if (
    targetWedding.is_partner_connected &&
    existingPartnerEmail &&
    existingPartnerEmail !== cleanUserEmail
  ) {
    return {
      error: {
        status: 400,
        body: {
          success: false,
          message: "Workspace pernikahan ini sudah terhubung dengan pasangan lain.",
        },
      },
    };
  }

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
      const hwPartner = String(hw.partner_user_email || hw.partner_email || "")
        .toLowerCase()
        .trim();
      const hwPrimary = String(hw.primary_user_email || "").toLowerCase().trim();
      if (
        hw.is_partner_connected &&
        hwPartner &&
        hwPartner !== cleanUserEmail &&
        hwPrimary !== cleanUserEmail
      ) {
        return {
          error: {
            status: 409,
            body: { success: false, message: "Workspace lama sedang aktif dengan pasangan lain." },
          },
        };
      }
      historicalWedding = hw;
    }
  }

  let scenario: PairScenario = "FIRST_PAIR";
  if (historicalWedding) {
    scenario = "RECONNECT";
  } else {
    const exPartnerHistory = await db`
      SELECT id FROM couple_history
      WHERE wedding_id = ${targetWedding.id}::uuid
        AND LOWER(user1_email) != ${cleanUserEmail}
        AND LOWER(user2_email) != ${cleanUserEmail}
      LIMIT 1
    `;
    if (exPartnerHistory.length > 0) {
      scenario = "NEW_PARTNER_ISOLATED";
    }
  }

  const activeTargetId =
    scenario === "RECONNECT" && historicalWedding
      ? String(historicalWedding.id)
      : scenario === "FIRST_PAIR"
      ? String(targetWedding.id)
      : "";

  let joinerSourceRow: DbRow | null = null;
  if (userActiveWedding && String(userActiveWedding.id) !== activeTargetId) {
    const pureSolo = await isPureSoloWedding(db, String(userActiveWedding.id));
    if (pureSolo) {
      joinerSourceRow = userActiveWedding;
    }
  }

  return {
    ctx: {
      db,
      cleanUserEmail,
      targetWedding,
      targetOwnerEmail,
      targetOwnerRow,
      userActiveWedding,
      joinerSourceRow,
      coupleRecord,
      historicalWedding,
      scenario,
    },
  };
}

export async function previewPartnerPair(
  actor: ResolvedActor,
  inviteCode: string
): Promise<PairServiceResult> {
  const db = getSql();
  if (!db) {
    return { status: 503, body: { success: false, message: "Database not configured" } };
  }

  const resolved = await resolvePairContext(db, actor.email, inviteCode);
  if (resolved.error) return resolved.error;
  const ctx = resolved.ctx!;

  if (ctx.scenario === "ALREADY_CONNECTED") {
    return {
      status: 200,
      body: {
        success: true,
        scenario: "ALREADY_CONNECTED",
        requiresChoice: false,
        richestSide: "TIE",
        recommendedStrategy: "KEEP_TARGET",
      },
    };
  }

  const targetSourceRow =
    ctx.scenario === "RECONNECT"
      ? ctx.historicalWedding
      : ctx.scenario === "NEW_PARTNER_ISOLATED"
      ? null
      : ctx.targetWedding;

  const targetScalars = extractScalarFieldsFromRow(targetSourceRow);
  const joinerScalars = extractScalarFieldsFromRow(ctx.joinerSourceRow);
  const targetMetrics = computeWorkspaceRichness(
    targetScalars,
    parsePlanJson(targetSourceRow?.plan_data),
    targetSourceRow?.updated_at
  );
  const joinerMetrics = computeWorkspaceRichness(
    joinerScalars,
    parsePlanJson(ctx.joinerSourceRow?.plan_data),
    ctx.joinerSourceRow?.updated_at
  );
  const decision = decidePairingPreview(targetMetrics, joinerMetrics);

  const ownerName = String(ctx.targetOwnerRow?.name || ctx.targetOwnerEmail || "Pemilik Kode");
  const joinerName = String(actor.userRow?.name || actor.sessionName || ctx.cleanUserEmail);

  return {
    status: 200,
    body: {
      success: true,
      scenario: ctx.scenario,
      requiresChoice: decision.requiresChoice,
      richestSide: decision.richestSide,
      recommendedStrategy: decision.recommendedStrategy,
      targetSummary: {
        ownerName,
        ownerEmail: ctx.targetOwnerEmail,
        ...targetMetrics,
      },
      joinerSummary: {
        ownerName: joinerName,
        ownerEmail: ctx.cleanUserEmail,
        ...joinerMetrics,
      },
    },
  };
}

export async function executePartnerPair(
  actor: ResolvedActor,
  input: PairInput
): Promise<PairServiceResult> {
  const db = getSql();
  if (!db) {
    return { status: 503, body: { success: false, message: "Database not configured" } };
  }

  const cleanUserEmail = actor.email;
  const resolved = await resolvePairContext(db, cleanUserEmail, input.inviteCode);
  if (resolved.error) return resolved.error;
  const ctx = resolved.ctx!;

  if (ctx.scenario === "ALREADY_CONNECTED") {
    const r2 = await db`SELECT * FROM users WHERE LOWER(email) = ${cleanUserEmail} LIMIT 1`;
    const weddingDto = buildWeddingDto(
      ctx.targetWedding,
      cleanUserEmail,
      ctx.targetOwnerRow,
      r2[0] || null,
      true
    );
    const tokenVersion = Number(r2[0]?.token_version ?? actor.tokenVersion ?? 0);
    return {
      status: 200,
      workspaceToken: createWorkspaceToken(cleanUserEmail, weddingDto.id, 30, tokenVersion),
      body: {
        success: true,
        message: "Anda sudah terhubung di workspace pernikahan ini.",
        isRestoredFromSamePartner: false,
        version: weddingDto.version,
        wedding: weddingDto,
        user: r2[0] ? formatUserRow(r2[0]) : null,
        planData: parsePlanJson(ctx.targetWedding.plan_data),
      },
    };
  }

  const resolvedOwnerRole: "GROOM" | "BRIDE" =
    ctx.targetOwnerRow?.role === "BRIDE" ? "BRIDE" : "GROOM";
  const effectiveUser2Role: "GROOM" | "BRIDE" = resolvedOwnerRole === "GROOM" ? "BRIDE" : "GROOM";
  const effectiveUser2Avatar =
    input.userAvatarCardId || (effectiveUser2Role === "GROOM" ? "soga-kawung" : "champagne-melati");
  const effectiveUser2Name =
    input.userName || (effectiveUser2Role === "GROOM" ? "Calon Suami" : "Calon Istri");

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
      avatar_card_id = COALESCE(NULLIF(${input.userAvatarCardId || null}, ''), users.avatar_card_id),
      role = ${effectiveUser2Role},
      updated_at = NOW()
    RETURNING *
  `;
  const joinerRow = upsertedJoiner[0] || null;
  const joinerDisplayName = String(joinerRow?.name || effectiveUser2Name);
  const ownerDisplayName = String(ctx.targetOwnerRow?.name || "");
  const tokenVersion = Number(joinerRow?.token_version ?? actor.tokenVersion ?? 0);

  const targetSourceRow =
    ctx.scenario === "RECONNECT"
      ? ctx.historicalWedding
      : ctx.scenario === "NEW_PARTNER_ISOLATED"
      ? null
      : ctx.targetWedding;

  const reconciled = reconcileWorkspacesForPairing({
    targetScalars: extractScalarFieldsFromRow(targetSourceRow),
    targetPlan: parsePlanJson(targetSourceRow?.plan_data),
    targetUpdatedAt: targetSourceRow?.updated_at,
    joinerScalars: extractScalarFieldsFromRow(ctx.joinerSourceRow),
    joinerPlan: parsePlanJson(ctx.joinerSourceRow?.plan_data),
    joinerUpdatedAt: ctx.joinerSourceRow?.updated_at,
    strategy: input.strategy,
    preserveSharedResetAt: ctx.scenario === "RECONNECT",
    groomAccountName: resolvedOwnerRole === "GROOM" ? ownerDisplayName : joinerDisplayName,
    brideAccountName: resolvedOwnerRole === "BRIDE" ? ownerDisplayName : joinerDisplayName,
  });

  const s = reconciled.mergedScalars;
  const shouldClearJoinerSlug =
    reconciled.slugSource === "JOINER" && Boolean(ctx.joinerSourceRow?.id);
  const joinerSoloId = ctx.joinerSourceRow?.id ? String(ctx.joinerSourceRow.id) : "";

  const finalPlanWithLog = appendPairingActivity(
    reconciled.mergedPlan,
    joinerDisplayName,
    effectiveUser2Role,
    ctx.scenario === "RECONNECT"
      ? "Terhubung kembali dengan pasangan"
      : "Terhubung ke workspace pasangan",
    `Strategi: ${reconciled.resolvedStrategy} · Prioritas: ${reconciled.richestSide} · Total ${reconciled.mergedItemCount} item`
  );
  const planJson = JSON.stringify(finalPlanWithLog);

  let activeWeddingId = String(ctx.targetWedding.id);
  if (ctx.scenario === "RECONNECT" && ctx.historicalWedding) {
    activeWeddingId = String(ctx.historicalWedding.id);
    const safePrimary = String(
      ctx.historicalWedding.primary_user_email || ctx.coupleRecord?.user1_email || ctx.targetOwnerEmail
    )
      .toLowerCase()
      .trim();
    const safePartner =
      safePrimary === cleanUserEmail ? ctx.targetOwnerEmail : cleanUserEmail;
    const partnerRow = safePartner === cleanUserEmail ? joinerRow : ctx.targetOwnerRow;

    await db.transaction((txn) => [
      shouldClearJoinerSlug
        ? txn`UPDATE weddings SET slug = NULL, updated_at = NOW() WHERE id = ${joinerSoloId}::uuid`
        : txn`SELECT 1`,
      ctx.coupleRecord
        ? txn`
            UPDATE couple_history
            SET status = 'ACTIVE', unpaired_at = NULL, updated_at = NOW()
            WHERE id = ${ctx.coupleRecord.id}::uuid
          `
        : txn`SELECT 1`,
      txn`
        UPDATE weddings SET
          title = ${s.title},
          groom_name = ${s.groomName},
          bride_name = ${s.brideName},
          wedding_date = ${s.weddingDate || null},
          city = ${s.city || null},
          target_budget = ${s.targetBudget},
          current_savings = ${s.currentSavings},
          slug = ${s.slug || null},
          venue_name = ${s.venueName || null},
          venue_address = ${s.venueAddress || null},
          mahar_details = ${s.maharDetails || null},
          wali_nikah = ${s.waliNikah || null},
          penghulu = ${s.penghulu || null},
          saksi_nikah = ${s.saksiNikah || null},
          is_partner_connected = TRUE,
          primary_user_email = ${safePrimary || null},
          partner_name = ${String(partnerRow?.name || joinerDisplayName)},
          partner_email = ${safePartner},
          partner_user_email = ${safePartner},
          partner_role = ${String(partnerRow?.role || effectiveUser2Role)},
          partner_avatar_card_id = ${String(partnerRow?.avatar_card_id || effectiveUser2Avatar)},
          plan_data = ${planJson},
          version = version + 1,
          updated_at = NOW()
        WHERE id = ${activeWeddingId}::uuid
      `,
    ]);
  } else if (ctx.scenario === "NEW_PARTNER_ISOLATED") {
    const newWeddingId = crypto.randomUUID();
    const newInviteCode = generateSecureInviteCode();
    await db.transaction((txn) => [
      shouldClearJoinerSlug
        ? txn`UPDATE weddings SET slug = NULL, updated_at = NOW() WHERE id = ${joinerSoloId}::uuid`
        : txn`SELECT 1`,
      txn`
        INSERT INTO weddings (
          id, title, invite_code, groom_name, bride_name, wedding_date, city,
          target_budget, current_savings, slug, venue_name, venue_address,
          mahar_details, wali_nikah, penghulu, saksi_nikah,
          is_partner_connected, primary_user_email,
          partner_name, partner_email, partner_user_email, partner_role, partner_avatar_card_id,
          plan_data, version, updated_at
        ) VALUES (
          ${newWeddingId}::uuid,
          ${s.title},
          ${newInviteCode},
          ${s.groomName},
          ${s.brideName},
          ${s.weddingDate || null},
          ${s.city || null},
          ${s.targetBudget},
          ${s.currentSavings},
          ${s.slug || null},
          ${s.venueName || null},
          ${s.venueAddress || null},
          ${s.maharDetails || null},
          ${s.waliNikah || null},
          ${s.penghulu || null},
          ${s.saksiNikah || null},
          TRUE,
          ${ctx.targetOwnerEmail || null},
          ${joinerDisplayName},
          ${cleanUserEmail},
          ${cleanUserEmail},
          ${effectiveUser2Role},
          ${effectiveUser2Avatar},
          ${planJson},
          0,
          NOW()
        )
      `,
      txn`
        INSERT INTO couple_history (user1_email, user2_email, wedding_id, status, updated_at)
        VALUES (${ctx.targetOwnerEmail}, ${cleanUserEmail}, ${newWeddingId}::uuid, 'ACTIVE', NOW())
      `,
    ]);
    activeWeddingId = newWeddingId;
  } else {
    await db.transaction((txn) => [
      shouldClearJoinerSlug
        ? txn`UPDATE weddings SET slug = NULL, updated_at = NOW() WHERE id = ${joinerSoloId}::uuid`
        : txn`SELECT 1`,
      txn`
        UPDATE couple_history
        SET status = 'UNPAIRED', unpaired_at = NOW(), updated_at = NOW()
        WHERE wedding_id = ${activeWeddingId}::uuid AND status = 'ACTIVE'
      `,
      txn`
        INSERT INTO couple_history (user1_email, user2_email, wedding_id, status, updated_at)
        VALUES (${ctx.targetOwnerEmail}, ${cleanUserEmail}, ${activeWeddingId}::uuid, 'ACTIVE', NOW())
      `,
      txn`
        UPDATE weddings SET
          title = ${s.title},
          groom_name = ${s.groomName},
          bride_name = ${s.brideName},
          wedding_date = ${s.weddingDate || null},
          city = ${s.city || null},
          target_budget = ${s.targetBudget},
          current_savings = ${s.currentSavings},
          slug = ${s.slug || null},
          venue_name = ${s.venueName || null},
          venue_address = ${s.venueAddress || null},
          mahar_details = ${s.maharDetails || null},
          wali_nikah = ${s.waliNikah || null},
          penghulu = ${s.penghulu || null},
          saksi_nikah = ${s.saksiNikah || null},
          is_partner_connected = TRUE,
          partner_name = ${joinerDisplayName},
          partner_email = ${cleanUserEmail},
          partner_user_email = ${cleanUserEmail},
          partner_role = ${effectiveUser2Role},
          partner_avatar_card_id = ${effectiveUser2Avatar},
          primary_user_email = COALESCE(primary_user_email, ${ctx.targetOwnerEmail || null}),
          plan_data = ${planJson},
          version = version + 1,
          updated_at = NOW()
        WHERE id = ${activeWeddingId}::uuid
      `,
    ]);
  }

  const updatedRows = await db`SELECT * FROM weddings WHERE id = ${activeWeddingId}::uuid LIMIT 1`;
  const finalWedding = updatedRows[0];
  const weddingDto = buildWeddingDto(finalWedding, cleanUserEmail, ctx.targetOwnerRow, joinerRow, true);
  const pairToken = createWorkspaceToken(cleanUserEmail, weddingDto.id, 30, tokenVersion);

  return {
    status: 200,
    workspaceToken: pairToken,
    body: {
      success: true,
      message: `Selamat! Anda berhasil terhubung dengan ${weddingDto.partnerInfo?.name || "Pasangan Anda"}. Workspace pernikahan kini tersinkron!`,
      isRestoredFromSamePartner: ctx.scenario === "RECONNECT",
      version: weddingDto.version,
      wedding: weddingDto,
      user: joinerRow ? formatUserRow(joinerRow) : null,
      planData: finalPlanWithLog,
      reconciliation: {
        scenario: ctx.scenario,
        strategyUsed: reconciled.resolvedStrategy,
        richestSide: reconciled.richestSide,
        targetItemCount: reconciled.targetMetrics.contentItemCount,
        joinerItemCount: reconciled.joinerMetrics.contentItemCount,
        mergedItemCount: reconciled.mergedItemCount,
      },
    },
  };
}
