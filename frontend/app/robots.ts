import type { MetadataRoute } from "next";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://mypianobuddy.com").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/billing-admin", "/people", "/marketing", "/institution", "/settings", "/subscription"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
