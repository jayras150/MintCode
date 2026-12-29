import type { MetadataRoute } from "next";

/**
 * robots.txt publik.
 * CATATAN KEAMANAN: JANGAN PERNAH mencantumkan URL/route admin di sini.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/pricing", "/templates"],
        disallow: ["/api/", "/chat/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
