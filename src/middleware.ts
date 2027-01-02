import { NextRequest, NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_EXEMPT_PREFIXES = [
  "/api/auth/callback/",
  "/api/auth/signin/",
  "/api/auth/signout",
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith("/api/") || !MUTATING_METHODS.has(req.method)) {
    return NextResponse.next();
  }

  if (CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return NextResponse.json(
      { success: false, message: "Forbidden: cross-site request rejected." },
      { status: 403 }
    );
  }

  const origin = req.headers.get("origin");
  if (origin) {
    const forwardedHost =
      process.env.VERCEL === "1"
        ? req.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
        : undefined;
    const reqHost = forwardedHost || req.headers.get("host") || req.nextUrl.host;
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== reqHost) {
        return NextResponse.json(
          { success: false, message: "Forbidden: origin mismatch." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, message: "Forbidden: invalid origin header." },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
