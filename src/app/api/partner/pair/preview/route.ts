import { NextRequest, NextResponse } from "next/server";
import { pairPreviewSchema } from "@/lib/validation";
import { resolveActor } from "@/server/auth/resolve-actor";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";
import { previewPartnerPair } from "@/server/wedding/pair-service";

export async function POST(req: NextRequest) {
  try {
    const clientIp = getSafeClientIp(req);
    const rl = await checkRateLimit(`partner-pair-preview:${clientIp}`, 10, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Terlalu banyak percobaan memeriksa kode. Silakan tunggu 1 menit.",
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const actor = await resolveActor(req);
    if (!actor) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = pairPreviewSchema.safeParse(rawBody);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join(", ");
      return NextResponse.json(
        { success: false, message: msg || "Kode pasangan wajib diisi" },
        { status: 400 }
      );
    }

    const result = await previewPartnerPair(actor, parsed.data.inviteCode);
    return NextResponse.json(result.body, { status: result.status });
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}
