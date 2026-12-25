import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/invitation/", "/registry/"],
        disallow: [
          "/api/",
          "/account",
          "/activity",
          "/administration",
          "/alignment",
          "/budget",
          "/ceremony",
          "/guests",
          "/post-wedding",
          "/rundown",
          "/savings",
          "/seserahan",
          "/timeline",
          "/vendors",
        ],
      },
    ],
    sitemap: `${process.env.NEXT_PUBLIC_APP_URL || "https://hajatkita.vercel.app"}/sitemap.xml`,
  };
}
