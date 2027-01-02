export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextRequest, NextResponse } from "next/server";
import { resolveActor } from "@/server/auth/resolve-actor";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";
import { handlePublicSlugGet } from "@/server/wedding/public-view";
import { handlePublicRsvp } from "@/server/wedding/rsvp-service";
import { handlePublicGiftClaim } from "@/server/wedding/gift-claim-service";
import {
  handleAuthenticatedSyncGet,
  handleAuthenticatedSyncPost,
} from "@/server/wedding/sync-service";

const MAX_SYNC_BODY_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_PUBLIC_BODY_BYTES = 10 * 1024; // 10KB

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug")?.trim().toLowerCase();
    const reqEmail = searchParams.get("email")?.trim().toLowerCase();

    // 1. Public Access: ONLY by ?slug (rate-limited)
    if (slug) {
      const ip = getSafeClientIp(req);
      const rl = await checkRateLimit(`public-slug:${ip}`, 30, 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { success: false, message: "Terlalu banyak permintaan. Silakan tunggu beberapa saat." },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
        );
      }
      return await handlePublicSlugGet(slug);
    }

    // 2. Authenticated Session or Verified v2 Workspace Token (NO ?email&code bypass, NO ?code oracle)
    const actor = await resolveActor(req);
    if (!actor) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Akses ditolak: Diperlukan sesi login atau token workspace yang sah untuk mengakses data ini.",
        },
        { status: 401 }
      );
    }

    if (reqEmail && reqEmail !== actor.email) {
      return NextResponse.json(
        {
          success: false,
          message: "Akses ditolak: Parameter email tidak sesuai dengan identitas autentikasi Anda.",
        },
        { status: 403 }
      );
    }

    return await handleAuthenticatedSyncGet(actor, req.headers.get("if-none-match"));
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getSafeClientIp(req);

    // Pre-check Content-Length header
    const contentLength = req.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_SYNC_BODY_BYTES) {
      return NextResponse.json(
        { success: false, message: "Ukuran permintaan melebihi batas maksimal (2MB)" },
        { status: 413 }
      );
    }

    const rawBody = await req.text();
    // Enforce byte cap even when Transfer-Encoding: chunked omits Content-Length
    if (Buffer.byteLength(rawBody, "utf8") > MAX_SYNC_BODY_BYTES) {
      return NextResponse.json(
        { success: false, message: "Ukuran permintaan melebihi batas maksimal (2MB)" },
        { status: 413 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, message: "Format JSON tidak valid" },
        { status: 400 }
      );
    }

    // 1. Public unauthenticated actions (RSVP & CLAIM_GIFT)
    if (body?.action === "RSVP" || body?.action === "CLAIM_GIFT") {
      if (Buffer.byteLength(rawBody, "utf8") > MAX_PUBLIC_BODY_BYTES) {
        return NextResponse.json(
          { success: false, message: "Ukuran permintaan melebihi batas maksimal (10KB)" },
          { status: 413 }
        );
      }
      const rl = await checkRateLimit(`public-action:${clientIp}`, 10, 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { success: false, message: "Terlalu banyak permintaan. Silakan tunggu beberapa saat." },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
        );
      }
      const actionSlug =
        typeof body.slug === "string" ? body.slug.trim().toLowerCase().slice(0, 100) : "";
      if (actionSlug) {
        const slugRl = await checkRateLimit(`public-slug-write:${actionSlug}`, 60, 60 * 1000);
        if (!slugRl.allowed) {
          return NextResponse.json(
            { success: false, message: "Lalu lintas undangan sedang tinggi. Silakan coba lagi sebentar." },
            { status: 429, headers: { "Retry-After": String(slugRl.retryAfterSeconds) } }
          );
        }
      }
      if (body.action === "RSVP") {
        return await handlePublicRsvp(body);
      }
      return await handlePublicGiftClaim(body);
    }

    // 2. Authenticated Full Save / Auto-Save (NO body.token acceptance)
    const actor = await resolveActor(req);
    if (!actor) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Akses ditolak: Sesi login atau token workspace bertanda-tangan sah diperlukan untuk menyimpan perubahan.",
        },
        { status: 401 }
      );
    }

    return await handleAuthenticatedSyncPost(req, actor, body);
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}
