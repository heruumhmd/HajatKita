import { NextRequest, NextResponse } from "next/server";
import { getSql, type DbRow } from "@/db";
import { findWeddingFingerprintForEmail, findWeddingForEmail } from "@/db/find-wedding";
import { mergePlanData, type PlanData } from "@/lib/merge-plan-data";
import { createWorkspaceToken, generateSecureInviteCode } from "@/lib/auth-token";
import { isHttpsRuntime } from "@/lib/env";
import { syncPayloadSchema } from "@/lib/validation";
import type { ResolvedActor } from "@/server/auth/resolve-actor";
import {
  buildWeddingDto,
  buildWeakEtag,
  fetchCoupleRows,
  formatUserRow,
  toEpoch,
} from "@/server/wedding/couple-mapper";

function getPgErrorFields(err: unknown): { code: string; constraint: string; message: string } {
  if (typeof err !== "object" || err === null) {
    return { code: "", constraint: "", message: "" };
  }
  const e = err as { code?: unknown; constraint?: unknown; message?: unknown; cause?: unknown };
  const cause =
    typeof e.cause === "object" && e.cause !== null
      ? (e.cause as { code?: unknown; constraint?: unknown; message?: unknown })
      : null;
  return {
    code: String(e.code || cause?.code || ""),
    constraint: String(e.constraint || cause?.constraint || ""),
    message: String(e.message || cause?.message || ""),
  };
}

function isSlugUniqueViolation(err: unknown): boolean {
  const { code, msg, constraint } = (() => {
    const info = getPgErrorFields(err);
    return { code: info.code, msg: info.message, constraint: info.constraint };
  })();
  return (
    code === "23505" &&
    (msg.includes("slug") || constraint.includes("slug"))
  );
}

function parseDateInput(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string" && value.trim() !== "") {
    return value.trim().split("T")[0];
  }
  if (value instanceof Date) {
    return value.toISOString().split("T")[0];
  }
  return null;
}

function parsePlanJson(raw: unknown): PlanData {
  if (!raw || typeof raw !== "string") return {};
  try {
    return JSON.parse(raw) as PlanData;
  } catch {
    return {};
  }
}

function mergeScalarText(
  incoming: unknown,
  existing: unknown,
  allowEmpty: boolean
): string | null {
  if (incoming === undefined) {
    return existing ? String(existing) : null;
  }
  const trimmed = typeof incoming === "string" ? incoming.trim() : "";
  if (trimmed !== "") return trimmed;
  if (allowEmpty) return null;
  return existing ? String(existing) : null;
}

function mergeScalarNum(
  incoming: unknown,
  existing: unknown,
  allowZero: boolean
): number {
  if (incoming === undefined) {
    return Number(existing ?? 0) || 0;
  }
  const n = Number(incoming) || 0;
  if (n > 0 || allowZero) return n;
  return Number(existing ?? 0) || 0;
}

function getPgErrorCode(err: unknown): string | undefined {
  const code = getPgErrorFields(err).code;
  return code || undefined;
}

export async function handleAuthenticatedSyncGet(
  actor: ResolvedActor,
  ifNoneMatch?: string | null
): Promise<NextResponse> {
  const db = getSql();
  if (!db) {
    return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
  }

  const email = actor.email;
  const [userRowResult, fingerprint] = await Promise.all([
    actor.userRow
      ? Promise.resolve(actor.userRow)
      : db`SELECT * FROM users WHERE LOWER(email) = ${email} LIMIT 1`.then((r) => r[0] ?? null),
    findWeddingFingerprintForEmail(email),
  ]);

  const userRow = userRowResult;
  const userProfile = userRow ? formatUserRow(userRow) : null;
  const tokenVersion = Number(userRow?.token_version ?? actor.tokenVersion ?? 0);

  if (!fingerprint) {
    return NextResponse.json({ success: true, exists: false, data: null, user: userProfile });
  }

  const partnerEmailCandidate =
    fingerprint.is_partner_connected
      ? fingerprint.primary_user_email === email
        ? fingerprint.partner_user_email || fingerprint.partner_email || ""
        : fingerprint.primary_user_email || ""
      : "";

  let partnerUpdatedEpoch = 0;
  if (partnerEmailCandidate && partnerEmailCandidate !== email) {
    const pRows = await db`
      SELECT updated_at FROM users WHERE LOWER(email) = ${partnerEmailCandidate} LIMIT 1
    `;
    partnerUpdatedEpoch = toEpoch(pRows[0]?.updated_at);
  }

  const etag = buildWeakEtag(
    fingerprint.id,
    fingerprint.version,
    fingerprint.invite_code,
    fingerprint.is_partner_connected,
    toEpoch(userRow?.updated_at),
    partnerUpdatedEpoch
  );

  if (ifNoneMatch && ifNoneMatch.trim() === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "private, no-cache",
      },
    });
  }

  const weddingRows = await db`SELECT * FROM weddings WHERE id = ${fingerprint.id}::uuid LIMIT 1`;
  const weddingRow = weddingRows[0] ?? null;
  if (!weddingRow) {
    return NextResponse.json({ success: true, exists: false, data: null, user: userProfile });
  }

  const parsedPlanData = parsePlanJson(weddingRow.plan_data);
  const { isConnected, user1Row, user2Row } = await fetchCoupleRows(weddingRow);
  const wedding = buildWeddingDto(weddingRow, email, user1Row, user2Row, isConnected);
  const workspaceToken = createWorkspaceToken(email, wedding.id, 30, tokenVersion);

  const response = NextResponse.json(
    {
      success: true,
      exists: true,
      version: wedding.version,
      inviteCode: wedding.inviteCode,
      wedding,
      user: userProfile,
      planData: parsedPlanData,
    },
    {
      headers: {
        ETag: etag,
        "Cache-Control": "private, no-cache",
      },
    }
  );

  response.cookies.set("hajat_workspace_token", workspaceToken, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRuntime(),
    maxAge: 30 * 24 * 60 * 60,
  });

  return response;
}

async function computePostResponseEtag(
  db: NonNullable<ReturnType<typeof getSql>>,
  weddingRow: DbRow,
  userEmail: string,
  userRow: DbRow | null,
  isConnected: boolean
): Promise<string> {
  const primary = weddingRow.primary_user_email
    ? String(weddingRow.primary_user_email).toLowerCase().trim()
    : "";
  const partner = weddingRow.partner_user_email
    ? String(weddingRow.partner_user_email).toLowerCase().trim()
    : weddingRow.partner_email
    ? String(weddingRow.partner_email).toLowerCase().trim()
    : "";
  const partnerEmailCandidate = isConnected
    ? primary === userEmail
      ? partner
      : primary
    : "";
  let partnerUpdatedEpoch = 0;
  if (partnerEmailCandidate && partnerEmailCandidate !== userEmail) {
    const pRows = await db`
      SELECT updated_at FROM users WHERE LOWER(email) = ${partnerEmailCandidate} LIMIT 1
    `;
    partnerUpdatedEpoch = toEpoch(pRows[0]?.updated_at);
  }
  return buildWeakEtag(
    String(weddingRow.id || ""),
    Number(weddingRow.version ?? 0),
    String(weddingRow.invite_code || ""),
    isConnected,
    toEpoch(userRow?.updated_at),
    partnerUpdatedEpoch
  );
}

export async function handleAuthenticatedSyncPost(
  _req: NextRequest,
  actor: ResolvedActor,
  rawBody: unknown
): Promise<NextResponse> {
  const db = getSql();
  if (!db) {
    return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
  }

  const parsed = syncPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    const errMsg = parsed.error.issues.map((i) => i.message).join(", ");
    return NextResponse.json({ success: false, message: errMsg || "Payload sinkronisasi tidak valid" }, { status: 400 });
  }

  const body = parsed.data;
  const userEmail = actor.email;
  const userInput = (body.user || {}) as Record<string, unknown>;
  const weddingInput = (body.wedding || {}) as Record<string, unknown>;

  // 1. Upsert user profile (FIX inverted COALESCE: incoming non-empty avatar/role updates persist!)
  const userName =
    (typeof userInput.name === "string" && userInput.name.trim()) ||
    actor.sessionName ||
    "Calon Pengantin";
  const isProfileExplicit = userInput.profileExplicit === true;
  const explicitProfileSave = body.explicitProfileSave === true;
  const hasExplicitNickname = isProfileExplicit && typeof userInput.nickname === "string";
  const userNicknameExplicit = hasExplicitNickname ? String(userInput.nickname).trim() : null;
  const userNickname = hasExplicitNickname
    ? String(userInput.nickname).trim()
    : (typeof userInput.nickname === "string" && userInput.nickname.trim()) ||
      userName.split(" ")[0] ||
      "Saya";
  const userImage =
    (typeof userInput.image === "string" && userInput.image.trim()) ||
    actor.sessionImage ||
    null;
  const userAvatar = typeof userInput.avatarCardId === "string" && userInput.avatarCardId.trim()
    ? userInput.avatarCardId.trim()
    : null;
  const userRole = userInput.role === "BRIDE" || userInput.role === "GROOM" ? userInput.role : null;
  const defaultAvatarForRole = userRole === "BRIDE" ? "champagne-melati" : "soga-kawung";
  const userPhone = typeof userInput.phone === "string" ? userInput.phone.trim() : null;
  const userBio = typeof userInput.bio === "string" ? userInput.bio.trim() : null;

  const upsertedUsers = await db`
    INSERT INTO users (name, nickname, email, image, avatar_card_id, role, phone, bio, updated_at)
    VALUES (
      ${userName},
      ${userNickname},
      ${userEmail},
      ${userImage},
      ${userAvatar || defaultAvatarForRole},
      ${userRole || "GROOM"},
      ${userPhone},
      ${userBio},
      NOW()
    )
    ON CONFLICT (email) DO UPDATE SET
      name = CASE
        WHEN EXCLUDED.name IN ('Calon Suami', 'Calon Istri', 'Calon Pengantin', 'Saya')
          AND users.name IS NOT NULL AND users.name != ''
          AND users.name NOT IN ('Calon Suami', 'Calon Istri', 'Calon Pengantin', 'Saya')
        THEN users.name
        ELSE COALESCE(NULLIF(EXCLUDED.name, ''), users.name)
      END,
      nickname = CASE
        WHEN ${hasExplicitNickname} THEN ${userNicknameExplicit}
        ELSE COALESCE(NULLIF(users.nickname, ''), NULLIF(EXCLUDED.nickname, ''))
      END,
      image = COALESCE(NULLIF(EXCLUDED.image, ''), users.image),
      avatar_card_id = CASE
        WHEN ${isProfileExplicit} THEN COALESCE(NULLIF(${userAvatar}, ''), users.avatar_card_id)
        ELSE COALESCE(users.avatar_card_id, ${userAvatar || defaultAvatarForRole})
      END,
      role = CASE
        WHEN ${isProfileExplicit} THEN COALESCE(NULLIF(${userRole}, ''), users.role)
        ELSE COALESCE(users.role, ${userRole || "GROOM"})
      END,
      phone = CASE
        WHEN ${isProfileExplicit} THEN COALESCE(${userPhone}, users.phone)
        ELSE COALESCE(users.phone, ${userPhone})
      END,
      bio = CASE
        WHEN ${isProfileExplicit} THEN COALESCE(${userBio}, users.bio)
        ELSE COALESCE(users.bio, ${userBio})
      END,
      updated_at = CASE
        WHEN ${isProfileExplicit} THEN NOW()
        ELSE users.updated_at
      END
    RETURNING *
  `;
  const persistedUserRow = upsertedUsers[0] || null;
  const persistedUserDto = persistedUserRow ? formatUserRow(persistedUserRow) : null;
  const tokenVersion = Number(persistedUserRow?.token_version ?? actor.tokenVersion ?? 0);

  // 2. Construct incoming PlanData
  const incomingPlanData: PlanData = {
    ...(typeof body.resetAt === "number" ? { resetAt: body.resetAt } : {}),
    savingContributions: body.savingContributions || [],
    checklist: body.checklist || [],
    seserahan: body.seserahan || [],
    postWedding: body.postWedding || [],
    guests: body.guests || [],
    familyQuota: body.familyQuota || undefined,
    rundown: body.rundown || [],
    budgetCategories: body.budgetCategories || [],
    vendors: body.vendors || [],
    alignmentTopics: body.alignmentTopics || [],
    adminSteps: body.adminSteps || [],
    activityLogs: body.activityLogs || [],
    lifeGoals: body.lifeGoals || [],
    deletedItemIds: body.deletedItemIds || [],
  };

  // 3. Deterministic wedding lookup
  const existingWedding = await findWeddingForEmail(userEmail);

  if (existingWedding) {
    const savedWeddingId = String(existingWedding.id);
    const { isConnected, user1Email, user2Email, user1Row, user2Row } = await fetchCoupleRows(existingWedding);

    // STRICT: Pairing columns come EXCLUSIVELY from DB / couple_history (NEVER from client payload!)
    const dbPrimaryEmail = user1Email || (existingWedding.primary_user_email ? String(existingWedding.primary_user_email) : userEmail);
    const dbPartnerEmail = isConnected ? user2Email || null : null;
    const dbPartnerName = isConnected ? (existingWedding.partner_name ? String(existingWedding.partner_name) : null) : null;
    const dbPartnerRole = isConnected ? (existingWedding.partner_role ? String(existingWedding.partner_role) : null) : null;
    const dbPartnerAvatar = isConnected ? (existingWedding.partner_avatar_card_id ? String(existingWedding.partner_avatar_card_id) : null) : null;

    const existingPlan = parsePlanJson(existingWedding.plan_data);
    const finalPlanData = mergePlanData(existingPlan, incomingPlanData);
    const planDataJson = JSON.stringify(finalPlanData);

    const existingSavingsList = Array.isArray(existingPlan.savingContributions)
      ? existingPlan.savingContributions
      : [];
    const mergedSavingsList = Array.isArray(finalPlanData.savingContributions)
      ? finalPlanData.savingContributions
      : [];
    const authoritativeSavings =
      mergedSavingsList.length > 0
        ? mergedSavingsList.reduce((sum, item) => sum + Math.max(0, Number(item?.amount) || 0), 0)
        : existingSavingsList.length > 0
        ? 0
        : mergeScalarNum(weddingInput.currentSavings, existingWedding.current_savings, explicitProfileSave);

    const inputGroom = typeof weddingInput.groomName === "string" ? weddingInput.groomName.trim() : "";
    const inputBride = typeof weddingInput.brideName === "string" ? weddingInput.brideName.trim() : "";
    const isInputCorruptedSame = Boolean(inputGroom && inputBride && inputGroom.toLowerCase() === inputBride.toLowerCase());
    const groomFromUsers = user1Row?.role === "GROOM" ? String(user1Row.name) : user2Row?.role === "GROOM" ? String(user2Row.name) : "";
    const brideFromUsers = user1Row?.role === "BRIDE" ? String(user1Row.name) : user2Row?.role === "BRIDE" ? String(user2Row.name) : "";

    const targetGroomName = isInputCorruptedSame
      ? groomFromUsers || String(existingWedding.groom_name || "")
      : inputGroom || groomFromUsers || String(existingWedding.groom_name || "");
    const targetBrideName = isInputCorruptedSame
      ? brideFromUsers || String(existingWedding.bride_name || "")
      : inputBride || brideFromUsers || String(existingWedding.bride_name || "");

    const incomingDate =
      weddingInput.weddingDate !== undefined ? parseDateInput(weddingInput.weddingDate) : undefined;
    const validWeddingDate =
      incomingDate === undefined
        ? existingWedding.wedding_date
          ? String(existingWedding.wedding_date)
          : null
        : incomingDate || (explicitProfileSave ? null : existingWedding.wedding_date ? String(existingWedding.wedding_date) : null);

    const incomingTitle = typeof weddingInput.title === "string" ? weddingInput.title.trim() : "";
    const resolvedTitle =
      explicitProfileSave && incomingTitle
        ? incomingTitle
        : incomingTitle && incomingTitle !== "Pernikahan Kita"
        ? incomingTitle
        : String(existingWedding.title || "Pernikahan Kita");

    const incomingSlugRaw = mergeScalarText(weddingInput.slug, existingWedding.slug, explicitProfileSave);
    const resolvedSlug = incomingSlugRaw ? incomingSlugRaw.toLowerCase() : null;

    const clientBaseVersion =
      typeof body.baseVersion === "number"
        ? body.baseVersion
        : typeof weddingInput.version === "number"
        ? weddingInput.version
        : 0;

    // STRICT OCC: single atomic conditional UPDATE; NEVER silently retry stale writes over newer DB state!
    let updateResult: DbRow[];
    try {
      updateResult = await db`
      UPDATE weddings SET
        title = ${resolvedTitle},
        groom_name = COALESCE(NULLIF(${targetGroomName}, ''), groom_name),
        bride_name = COALESCE(NULLIF(${targetBrideName}, ''), bride_name),
        wedding_date = ${validWeddingDate},
        city = ${mergeScalarText(weddingInput.city, existingWedding.city, explicitProfileSave)},
        target_budget = ${mergeScalarNum(weddingInput.targetBudget, existingWedding.target_budget, explicitProfileSave)},
        current_savings = ${authoritativeSavings},
        slug = ${resolvedSlug},
        venue_name = ${mergeScalarText(weddingInput.venueName, existingWedding.venue_name, explicitProfileSave)},
        venue_address = ${mergeScalarText(weddingInput.venueAddress, existingWedding.venue_address, explicitProfileSave)},
        mahar_details = ${mergeScalarText(weddingInput.maharDetails, existingWedding.mahar_details, explicitProfileSave)},
        wali_nikah = ${mergeScalarText(weddingInput.waliNikah, existingWedding.wali_nikah, explicitProfileSave)},
        penghulu = ${mergeScalarText(weddingInput.penghulu, existingWedding.penghulu, explicitProfileSave)},
        saksi_nikah = ${mergeScalarText(weddingInput.saksiNikah, existingWedding.saksi_nikah, explicitProfileSave)},
        is_partner_connected = ${isConnected},
        partner_name = ${dbPartnerName},
        partner_email = ${dbPartnerEmail},
        partner_user_email = ${dbPartnerEmail},
        partner_role = ${dbPartnerRole},
        partner_avatar_card_id = ${dbPartnerAvatar},
        primary_user_email = COALESCE(${dbPrimaryEmail}, primary_user_email),
        plan_data = ${planDataJson},
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${savedWeddingId}::uuid
        AND version = ${clientBaseVersion}
        AND (
          LOWER(primary_user_email) = ${userEmail}
          OR (
            is_partner_connected = TRUE
            AND (
              LOWER(partner_user_email) = ${userEmail}
              OR LOWER(partner_email) = ${userEmail}
            )
          )
        )
      RETURNING *
    `;
    } catch (err) {
      if (isSlugUniqueViolation(err)) {
        return NextResponse.json(
          {
            success: false,
            code: "SLUG_TAKEN",
            message: "Slug undangan sudah digunakan oleh pasangan lain. Silakan pilih slug lain.",
          },
          { status: 409 }
        );
      }
      throw err;
    }

    if (!updateResult || updateResult.length === 0) {
      // Re-verify membership before returning any workspace state (prevents post-unpair TOCTOU leak!)
      const freshRows = await db`SELECT * FROM weddings WHERE id = ${savedWeddingId}::uuid LIMIT 1`;
      const freshW = freshRows[0] || null;
      if (freshW) {
        const freshCouple = await fetchCoupleRows(freshW);
        const freshPrimary = String(freshW.primary_user_email || "").toLowerCase().trim();
        const freshPartner = String(freshW.partner_user_email || freshW.partner_email || "").toLowerCase().trim();
        const stillAuthorized =
          freshPrimary === userEmail ||
          (freshCouple.isConnected &&
            (freshCouple.user2Email === userEmail || freshPartner === userEmail));

        if (stillAuthorized) {
          const latestWedding = buildWeddingDto(
            freshW,
            userEmail,
            freshCouple.user1Row,
            freshCouple.user2Row,
            freshCouple.isConnected
          );
          const conflictEtag = await computePostResponseEtag(
            db,
            freshW,
            userEmail,
            persistedUserRow,
            freshCouple.isConnected
          );
          return NextResponse.json(
            {
              success: false,
              conflict: true,
              version: latestWedding.version,
              wedding: latestWedding,
              user: persistedUserDto,
              planData: parsePlanJson(freshW.plan_data),
              message: "Konflik versi: data telah diperbarui dari perangkat lain.",
            },
            {
              status: 409,
              headers: {
                ETag: conflictEtag,
                "Cache-Control": "private, no-cache",
              },
            }
          );
        }
      }

      // Actor is no longer authorized on savedWeddingId (unpaired concurrently) -> return ONLY actor's own solo workspace (or null)
      const ownWedding = await findWeddingForEmail(userEmail);
      if (ownWedding && String(ownWedding.id) !== savedWeddingId) {
        const ownCouple = await fetchCoupleRows(ownWedding);
        const ownDto = buildWeddingDto(
          ownWedding,
          userEmail,
          ownCouple.user1Row,
          ownCouple.user2Row,
          ownCouple.isConnected
        );
        return NextResponse.json(
          {
            success: false,
            conflict: true,
            unpaired: true,
            version: ownDto.version,
            wedding: ownDto,
            user: persistedUserDto,
            planData: parsePlanJson(ownWedding.plan_data),
            message: "Koneksi pasangan telah diputus dari perangkat lain.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          conflict: true,
          unpaired: true,
          version: 0,
          wedding: null,
          user: persistedUserDto,
          planData: null,
          message: "Koneksi pasangan telah diputus dari perangkat lain.",
        },
        { status: 409 }
      );
    }

    const updatedRow = updateResult[0];
    const authoritativeWedding = buildWeddingDto(
      updatedRow,
      userEmail,
      user1Row,
      user2Row,
      isConnected
    );
    const updatedEtag = await computePostResponseEtag(
      db,
      updatedRow,
      userEmail,
      persistedUserRow,
      isConnected
    );
    const workspaceToken = createWorkspaceToken(userEmail, authoritativeWedding.id, 30, tokenVersion);

    const response = NextResponse.json(
      {
        success: true,
        weddingId: authoritativeWedding.id,
        inviteCode: authoritativeWedding.inviteCode,
        version: authoritativeWedding.version,
        wedding: authoritativeWedding,
        user: persistedUserDto,
        planData: finalPlanData,
      },
      {
        headers: {
          ETag: updatedEtag,
          "Cache-Control": "private, no-cache",
        },
      }
    );

    response.cookies.set("hajat_workspace_token", workspaceToken, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRuntime(),
      maxAge: 30 * 24 * 60 * 60,
    });
    return response;
  }

  // Prevent a recently unpaired partner with a stale wedding UUID from cloning shared ex-partner data into a new solo wedding
  const incomingWeddingId = typeof weddingInput.id === "string" ? weddingInput.id.trim() : "";
  const isUuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(incomingWeddingId);
  if (isUuidLike) {
    return NextResponse.json(
      {
        success: false,
        conflict: true,
        unpaired: true,
        version: 0,
        wedding: null,
        user: persistedUserDto,
        planData: null,
        message: "Koneksi pasangan telah diputus atau workspace tidak lagi tersedia untuk akun ini.",
      },
      { status: 409 }
    );
  }

  // INSERT branch for new wedding (STRICT: NEVER trust client pairing fields on INSERT!)
  const planDataJson = JSON.stringify(incomingPlanData);
  const validWeddingDate = parseDateInput(weddingInput.weddingDate);
  const cleanSlug = typeof weddingInput.slug === "string" && weddingInput.slug.trim()
    ? weddingInput.slug.trim().toLowerCase()
    : null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const finalInviteCode = generateSecureInviteCode();
    try {
      const createdSavingsList = Array.isArray(incomingPlanData.savingContributions)
        ? incomingPlanData.savingContributions
        : [];
      const initialSavings =
        createdSavingsList.length > 0
          ? createdSavingsList.reduce((sum, item) => sum + Math.max(0, Number(item?.amount) || 0), 0)
          : Number(weddingInput.currentSavings || 0) || 0;
      const insertRows = await db`
        INSERT INTO weddings (
          title, invite_code, groom_name, bride_name, wedding_date, city,
          target_budget, current_savings, slug, venue_name, venue_address,
          mahar_details, wali_nikah, penghulu, saksi_nikah,
          is_partner_connected, partner_name, partner_email, partner_user_email, partner_role,
          partner_avatar_card_id, primary_user_email, plan_data, version, updated_at
        ) VALUES (
          ${String(weddingInput.title || "Pernikahan Kita")},
          ${finalInviteCode},
          ${String(weddingInput.groomName || "")},
          ${String(weddingInput.brideName || "")},
          ${validWeddingDate},
          ${String(weddingInput.city || "")},
          ${Number(weddingInput.targetBudget || 0) || 0},
          ${initialSavings},
          ${cleanSlug},
          ${String(weddingInput.venueName || "")},
          ${String(weddingInput.venueAddress || "")},
          ${String(weddingInput.maharDetails || "")},
          ${String(weddingInput.waliNikah || "")},
          ${String(weddingInput.penghulu || "")},
          ${String(weddingInput.saksiNikah || "")},
          FALSE,
          NULL,
          NULL,
          NULL,
          NULL,
          NULL,
          ${userEmail},
          ${planDataJson},
          0,
          NOW()
        )
        RETURNING *
      `;

      const createdRow = insertRows[0];
      const authoritativeWedding = buildWeddingDto(
        createdRow,
        userEmail,
        persistedUserRow,
        null,
        false
      );
      const createdEtag = buildWeakEtag(
        authoritativeWedding.id,
        authoritativeWedding.version,
        authoritativeWedding.inviteCode,
        false,
        toEpoch(persistedUserRow?.updated_at),
        0
      );
      const workspaceToken = createWorkspaceToken(userEmail, authoritativeWedding.id, 30, tokenVersion);

      const response = NextResponse.json(
        {
          success: true,
          weddingId: authoritativeWedding.id,
          inviteCode: authoritativeWedding.inviteCode,
          version: authoritativeWedding.version,
          wedding: authoritativeWedding,
          user: persistedUserDto,
          planData: incomingPlanData,
        },
        {
          headers: {
            ETag: createdEtag,
            "Cache-Control": "private, no-cache",
          },
        }
      );

      response.cookies.set("hajat_workspace_token", workspaceToken, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: isHttpsRuntime(),
        maxAge: 30 * 24 * 60 * 60,
      });
      return response;
    } catch (err) {
      if (isSlugUniqueViolation(err)) {
        return NextResponse.json(
          {
            success: false,
            code: "SLUG_TAKEN",
            message: "Slug undangan sudah digunakan oleh pasangan lain. Silakan pilih slug lain.",
          },
          { status: 409 }
        );
      }
      if (getPgErrorCode(err) === "23505") {
        // Check if another device created a solo wedding row simultaneously (XD-05)
        const concurrent = await findWeddingForEmail(userEmail);
        if (concurrent) {
          const concurrentCouple = await fetchCoupleRows(concurrent);
          const latestWedding = buildWeddingDto(
            concurrent,
            userEmail,
            concurrentCouple.user1Row,
            concurrentCouple.user2Row,
            concurrentCouple.isConnected
          );
          return NextResponse.json(
            {
              success: false,
              conflict: true,
              version: latestWedding.version,
              wedding: latestWedding,
              user: persistedUserDto,
              planData: parsePlanJson(concurrent.plan_data),
              message: "Workspace baru saja dibuat dari perangkat lain.",
            },
            { status: 409 }
          );
        }
        // Otherwise likely invite_code collision -> retry with new CSPRNG code
        continue;
      }
      throw err;
    }
  }

  return NextResponse.json(
    { success: false, message: "Gagal membuat workspace baru setelah beberapa percobaan." },
    { status: 500 }
  );
}
