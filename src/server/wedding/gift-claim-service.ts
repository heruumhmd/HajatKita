import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSql } from "@/db";
import { claimGiftSchema } from "@/lib/validation";

export async function handlePublicGiftClaim(body: unknown): Promise<NextResponse> {
  const db = getSql();
  if (!db) {
    return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
  }

  const parseResult = claimGiftSchema.safeParse(body);
  if (!parseResult.success) {
    const errMsg = parseResult.error.issues.map((e) => e.message).join(", ");
    return NextResponse.json({ success: false, message: errMsg || "Data klaim kado tidak valid" }, { status: 400 });
  }

  const { slug, weddingId, itemId, friendName } = parseResult.data;
  const MAX_RETRIES = 3;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    let wRow: Record<string, unknown> | null = null;
    if (weddingId) {
      const rows = await db`SELECT id, plan_data, version FROM weddings WHERE id = ${weddingId}::uuid LIMIT 1`;
      if (rows && rows.length > 0) wRow = rows[0];
    }
    if (!wRow && slug) {
      const rows = await db`SELECT id, plan_data, version FROM weddings WHERE LOWER(slug) = ${slug.toLowerCase()} LIMIT 1`;
      if (rows && rows.length > 0) wRow = rows[0];
    }

    if (!wRow) {
      return NextResponse.json({ success: false, message: "Pernikahan tidak ditemukan" }, { status: 404 });
    }

    const currentVersion = Number(wRow.version ?? 0);
    let planData: Record<string, unknown> = {};
    if (wRow.plan_data) {
      try {
        planData = JSON.parse(String(wRow.plan_data)) as Record<string, unknown>;
      } catch {
        planData = {};
      }
    }

    const postWedding = Array.isArray(planData.postWedding)
      ? [...(planData.postWedding as Array<Record<string, unknown>>)]
      : [];
    const targetItem = postWedding.find((item) => item?.id === itemId);
    if (!targetItem) {
      return NextResponse.json({ success: false, message: "Kado tidak ditemukan dalam wishlist." }, { status: 404 });
    }

    if (!targetItem.isGiftClaimable) {
      return NextResponse.json(
        { success: false, message: "Item ini tidak dibuka untuk klaim kado publik." },
        { status: 403 }
      );
    }

    if (targetItem.isAcquired || targetItem.claimedBy) {
      return NextResponse.json(
        {
          success: false,
          message: `Kado "${String(targetItem.name || "Kado")}" sudah dihadiahkan oleh rekan lain.`,
        },
        { status: 409 }
      );
    }

    const now = Date.now();
    const claimedItemName = String(targetItem.name || "Kado");
    planData.postWedding = postWedding.map((item) =>
      item?.id === itemId
        ? { ...item, isAcquired: true, claimedBy: friendName.trim(), _updatedAt: now }
        : item
    );

    const activityLogs = Array.isArray(planData.activityLogs)
      ? [...(planData.activityLogs as Array<Record<string, unknown>>)]
      : [];
    activityLogs.unshift({
      id: `act-${crypto.randomUUID()}`,
      userName: friendName.trim(),
      userRole: "COLLABORATOR",
      action: `Mengklaim kado pernikahan: "${claimedItemName}" dari wishlist`,
      actionType: "CLAIM",
      module: "POST_WEDDING",
      details: `Dihadiahkan oleh ${friendName.trim()} melalui registry wishlist publik`,
      timeAgo: "Baru saja",
      timestamp: now,
      createdAt: new Date(now).toISOString(),
    });
    planData.activityLogs = activityLogs.slice(0, 200);

    const updateResult = await db`
      UPDATE weddings SET
        plan_data = ${JSON.stringify(planData)},
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${wRow.id}::uuid AND version = ${currentVersion}
      RETURNING id, version
    `;

    if (updateResult && updateResult.length > 0) {
      return NextResponse.json({
        success: true,
        message: "Klaim kado berhasil disimpan ke database!",
      });
    }
  }

  return NextResponse.json(
    { success: false, conflict: true, message: "Terjadi konflik pembaruan klaim kado. Silakan coba lagi." },
    { status: 409 }
  );
}
