import { cache } from "react";
import { NextResponse } from "next/server";
import { getSql } from "@/db";

export interface PublicGiftItem {
  id: string;
  name: string;
  roomCategory: string;
  brand: string;
  price: number;
  purchaseUrl: string;
  priority: string;
  isGiftClaimable: true;
  isAcquired: boolean;
  claimedBy: string | null;
  notes: string;
}

export interface PublicRsvpWish {
  id: string;
  name: string;
  rsvpStatus: string;
  notes: string;
}

export interface PublicInvitationData {
  exists: boolean;
  wedding?: {
    title: string;
    groomName: string;
    brideName: string;
    weddingDate: string;
    city: string;
    venueName: string;
    venueAddress: string;
    maharDetails: string;
    slug: string;
  };
  wishes?: PublicRsvpWish[];
  stats?: {
    attendingCount: number;
    totalWishes: number;
  };
}

export interface PublicRegistryData {
  exists: boolean;
  wedding?: {
    groomName: string;
    brideName: string;
    weddingDate: string;
    city: string;
    venueName: string;
    venueAddress: string;
    slug: string;
  };
  postWedding?: PublicGiftItem[];
}

async function fetchPublicInvitationBySlug(slug: string): Promise<PublicInvitationData | null> {
  const db = getSql();
  if (!db) return null;

  const cleanSlug = slug.trim().toLowerCase();
  const rows = await db`
    SELECT title, groom_name, bride_name, wedding_date, city, slug, venue_name, venue_address, mahar_details, plan_data
    FROM weddings WHERE LOWER(slug) = ${cleanSlug} LIMIT 1
  `;
  if (!rows || rows.length === 0) {
    return { exists: false };
  }

  const row = rows[0];
  let wishes: PublicRsvpWish[] = [];
  let attendingCount = 0;

  if (row.plan_data) {
    try {
      const parsed = JSON.parse(String(row.plan_data)) as {
        guests?: Array<Record<string, unknown>>;
      };
      if (Array.isArray(parsed.guests)) {
        for (const g of parsed.guests) {
          if (
            g?.rsvpStatus === "CONFIRMED_ATTENDING" ||
            g?.rsvpStatus === "ATTENDING" ||
            g?.rsvpStatus === "HADIR"
          ) {
            const rawPax = Number(g.pax);
            const safePax = Number.isFinite(rawPax) ? Math.max(0, rawPax) : 1;
            attendingCount += safePax;
          }
          const isPublicRsvp =
            g?.source === "PUBLIC_RSVP" || g?.category === "Undangan Digital";
          const note = String(g?.notes || "").trim();
          if (isPublicRsvp && note) {
            wishes.push({
              id: String(g.id || ""),
              name: String(g.name || "Tamu"),
              rsvpStatus: String(g.rsvpStatus || "PENDING"),
              notes: note,
            });
          }
        }
        wishes = wishes.slice(0, 50);
      }
    } catch {
      wishes = [];
    }
  }

  return {
    exists: true,
    wedding: {
      title: String(row.title || "Pernikahan Kita"),
      groomName: String(row.groom_name || ""),
      brideName: String(row.bride_name || ""),
      weddingDate: String(row.wedding_date || ""),
      city: String(row.city || ""),
      venueName: String(row.venue_name || ""),
      venueAddress: String(row.venue_address || ""),
      maharDetails: String(row.mahar_details || ""),
      slug: String(row.slug || ""),
    },
    wishes,
    stats: {
      attendingCount,
      totalWishes: wishes.length,
    },
  };
}

export const getPublicInvitationBySlug = cache(fetchPublicInvitationBySlug);

async function fetchPublicRegistryBySlug(slug: string): Promise<PublicRegistryData | null> {
  const db = getSql();
  if (!db) return null;

  const cleanSlug = slug.trim().toLowerCase();
  const rows = await db`
    SELECT groom_name, bride_name, wedding_date, city, slug, venue_name, venue_address, plan_data
    FROM weddings WHERE LOWER(slug) = ${cleanSlug} LIMIT 1
  `;
  if (!rows || rows.length === 0) {
    return { exists: false };
  }

  const weddingRow = rows[0];
  let publicPostWedding: PublicGiftItem[] = [];

  if (weddingRow.plan_data) {
    try {
      const parsed = JSON.parse(String(weddingRow.plan_data)) as {
        postWedding?: Array<Record<string, unknown>>;
      };
      if (Array.isArray(parsed.postWedding)) {
        publicPostWedding = parsed.postWedding
          .filter((item) => Boolean(item?.isGiftClaimable))
          .map((item) => ({
            id: String(item.id || ""),
            name: String(item.name || ""),
            roomCategory: String(item.roomCategory || item.category || "Rumah Tangga"),
            brand: String(item.brand || ""),
            price: Number(item.price ?? item.estimatedCost ?? 0) || 0,
            purchaseUrl: String(item.purchaseUrl || ""),
            priority: String(item.priority || "NICE_TO_HAVE"),
            isGiftClaimable: true as const,
            isAcquired: Boolean(item.isAcquired),
            claimedBy: item.claimedBy ? String(item.claimedBy) : null,
            notes: String(item.notes || ""),
          }));
      }
    } catch {
      publicPostWedding = [];
    }
  }

  return {
    exists: true,
    wedding: {
      groomName: String(weddingRow.groom_name || ""),
      brideName: String(weddingRow.bride_name || ""),
      weddingDate: String(weddingRow.wedding_date || ""),
      city: String(weddingRow.city || ""),
      venueName: String(weddingRow.venue_name || ""),
      venueAddress: String(weddingRow.venue_address || ""),
      slug: String(weddingRow.slug || ""),
    },
    postWedding: publicPostWedding,
  };
}

export const getPublicRegistryBySlug = cache(fetchPublicRegistryBySlug);

export async function getPublicWeddingBySlug(slug: string): Promise<PublicRegistryData | null> {
  return getPublicRegistryBySlug(slug);
}

export async function handlePublicSlugGet(slug: string): Promise<NextResponse> {
  const db = getSql();
  if (!db) {
    return NextResponse.json({ success: false, message: "Database not configured" }, { status: 503 });
  }

  const data = await getPublicRegistryBySlug(slug);
  if (!data || !data.exists) {
    return NextResponse.json({ success: true, exists: false, data: null });
  }

  return NextResponse.json({
    success: true,
    exists: true,
    wedding: data.wedding,
    planData: {
      postWedding: data.postWedding || [],
    },
  });
}
