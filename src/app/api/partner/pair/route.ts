import { NextRequest, NextResponse } from "next/server";
import { isHttpsRuntime } from "@/lib/env";
import { pairSchema } from "@/lib/validation";
import { resolveActor } from "@/server/auth/resolve-actor";
import { checkRateLimit, getSafeClientIp } from "@/server/rate-limit";
import { executePartnerPair } from "@/server/wedding/pair-service";

export async function POST(req: NextRequest) {
  try {
    const clientIp = getSafeClientIp(req);
    const rl = await checkRateLimit(`partner-pair:${clientIp}`, 5, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Terlalu banyak percobaan memasangkan kode. Silakan tunggu 1 menit untuk mencoba kembali.",
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const actor = await resolveActor(req);
    if (!actor) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = pairSchema.safeParse(rawBody);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join(", ");
      return NextResponse.json(
        { success: false, message: msg || "Kode pasangan wajib diisi" },
        { status: 400 }
      );
    }

    const result = await executePartnerPair(actor, parsed.data);
    const response = NextResponse.json(result.body, { status: result.status });

    if (result.workspaceToken) {
      response.cookies.set("hajat_workspace_token", result.workspaceToken, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: isHttpsRuntime(),
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal pada server" },
      { status: 500 }
    );
  }
}
