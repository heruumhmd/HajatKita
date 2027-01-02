import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSql } from "@/db";
import { rsvpSchema } from "@/lib/validation";

const MAX_PUBLIC_RSVP_ENTRIES = 1000;
const MAX_PUBLIC_PLAN_DATA_BYTES = 1_500_000;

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

  const { slug, guest } = parseResult.data;
  const cleanSlug = (slug || "").trim().toLowerCase();
  if (!cleanSlug) {
    return NextResponse.json({ success: false, message: "Tautan undangan tidak valid" }, { status: 400 });
  }
  const MAX_RETRIES = 3;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const rows = await db`
      SELECT id, plan_data, version
      FROM weddings
      WHERE LOWER(slug) = ${cleanSlug}
        AND slug IS NOT NULL
        AND slug != ''
      LIMIT 1
    `;
    const wRow = rows && rows.length > 0 ? rows[0] : null;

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
    const publicRsvpCount = guests.filter(
      (g) => g?.source === "PUBLIC_RSVP" || g?.category === "Undangan Digital"
    ).length;
    if (publicRsvpCount >= MAX_PUBLIC_RSVP_ENTRIES) {
      return NextResponse.json(
        { success: false, message: "Batas konfirmasi RSVP publik pada undangan ini telah tercapai." },
        { status: 429 }
      );
    }

    const now = Date.now();
    const isDeclined = guest.rsvpStatus === "DECLINED";
    const safePax = isDeclined ? 0 : guest.pax !== undefined ? guest.pax : 2;

    // Never overwrite existing host-managed guest records on unauthenticated public RSVP.
    guests.unshift({
      id: `g-${crypto.randomUUID()}`,
      name: guest.name.trim(),
      phone: guest.phone || "-",
      side: guest.side || "BOTH",
      category: "Undangan Digital",
      source: "PUBLIC_RSVP",
      pax: safePax,
      rsvpStatus: guest.rsvpStatus || "CONFIRMED_ATTENDING",
      notes: guest.notes || "",
      envelopeAmount: 0,
      giftDescription: "",
      _updatedAt: now,
    });

    const activityLogs = Array.isArray(planData.activityLogs)
      ? [...(planData.activityLogs as Array<Record<string, unknown>>)]
      : [];
    activityLogs.unshift({
      id: `act-${crypto.randomUUID()}`,
      userName: guest.name,
      userRole: "COLLABORATOR",
      action: `Mengonfirmasi kehadiran via Undangan Digital (${
        isDeclined ? "Tidak Hadir" : `Hadir ${safePax} Pax`
      })`,
      actionType: "STATUS",
      module: "GUESTS",
      details: isDeclined
        ? "Konfirmasi berhalangan hadir melalui tautan undangan digital publik"
        : `Konfirmasi kehadiran ${safePax} Pax melalui tautan undangan digital publik`,
      timeAgo: "Baru saja",
      timestamp: now,
      createdAt: new Date(now).toISOString(),
    });

    // Drop oldest public COLLABORATOR logs first so RSVP spam cannot evict couple audit logs
    while (activityLogs.length > 200) {
      let dropIdx = -1;
      for (let i = activityLogs.length - 1; i >= 0; i--) {
        if (activityLogs[i]?.userRole === "COLLABORATOR") {
          dropIdx = i;
          break;
        }
      }
      if (dropIdx >= 0) {
        activityLogs.splice(dropIdx, 1);
      } else {
        activityLogs.pop();
      }
    }

    planData.guests = guests;
    planData.activityLogs = activityLogs;

    const serializedPlan = JSON.stringify(planData);
    if (Buffer.byteLength(serializedPlan, "utf8") > MAX_PUBLIC_PLAN_DATA_BYTES) {
      return NextResponse.json(
        { success: false, message: "Kapasitas data RSVP pada undangan ini telah penuh." },
        { status: 413 }
      );
    }

    const updateResult = await db`
      UPDATE weddings SET
        plan_data = ${serializedPlan},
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
