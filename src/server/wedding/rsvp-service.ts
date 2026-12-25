import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSql } from "@/db";
import { rsvpSchema } from "@/lib/validation";

export async function handlePublicRsvp(body: unknown): Promise<NextResponse> {
  const db = getSql();
  if (!db) {
    return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
  }

  const parseResult = rsvpSchema.safeParse(body);
  if (!parseResult.success) {
    const errMsg = parseResult.error.issues.map((e) => e.message).join(", ");
    return NextResponse.json({ success: false, message: errMsg || "Data RSVP tidak valid" }, { status: 400 });
  }

  const { slug, weddingId, guest } = parseResult.data;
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

    const guests = Array.isArray(planData.guests) ? [...(planData.guests as Array<Record<string, unknown>>)] : [];
    const existingIdx = guests.findIndex(
      (g) => String(g?.name || "").toLowerCase().trim() === guest.name.toLowerCase().trim()
    );

    const now = Date.now();
    if (existingIdx >= 0) {
      // Non-destructive merge: preserve existing envelopeAmount, giftDescription, and category!
      const prev = guests[existingIdx];
      guests[existingIdx] = {
        ...prev,
        id: prev.id,
        name: guest.name.trim(),
        phone: guest.phone && guest.phone !== "-" ? guest.phone : prev.phone || "-",
        side: guest.side || prev.side || "BOTH",
        category: prev.category || "Undangan Digital",
        pax: guest.pax !== undefined ? guest.pax : prev.pax ?? 2,
        rsvpStatus: guest.rsvpStatus || "CONFIRMED_ATTENDING",
        notes: guest.notes || prev.notes || "",
        envelopeAmount: prev.envelopeAmount ?? 0,
        giftDescription: prev.giftDescription ?? "",
        _updatedAt: now,
      };
    } else {
      guests.unshift({
        id: `g-${crypto.randomUUID()}`,
        name: guest.name.trim(),
        phone: guest.phone || "-",
        side: guest.side || "BOTH",
        category: "Undangan Digital",
        pax: guest.pax !== undefined ? guest.pax : 2,
        rsvpStatus: guest.rsvpStatus || "CONFIRMED_ATTENDING",
        notes: guest.notes || "",
        envelopeAmount: 0,
        giftDescription: "",
        _updatedAt: now,
      });
    }

    const activityLogs = Array.isArray(planData.activityLogs)
      ? [...(planData.activityLogs as Array<Record<string, unknown>>)]
      : [];
    activityLogs.unshift({
      id: `act-${crypto.randomUUID()}`,
      userName: guest.name,
      userRole: "COLLABORATOR",
      action: `Mengonfirmasi kehadiran via Undangan Digital (${
        guest.rsvpStatus === "CONFIRMED_ATTENDING" ? `Hadir ${guest.pax ?? 2} Pax` : "Tidak Hadir"
      })`,
      actionType: "STATUS",
      module: "GUESTS",
      details: `Konfirmasi kehadiran ${guest.pax ?? 2} Pax melalui tautan undangan digital publik`,
      timeAgo: "Baru saja",
      timestamp: now,
      createdAt: new Date(now).toISOString(),
    });

    planData.guests = guests;
    planData.activityLogs = activityLogs.slice(0, 500);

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
        message: "Konfirmasi kehadiran berhasil tersimpan ke database!",
      });
    }
  }

  return NextResponse.json(
    { success: false, conflict: true, message: "Terjadi konflik pembaruan data RSVP. Silakan coba lagi." },
    { status: 409 }
  );
}
