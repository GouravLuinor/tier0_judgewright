import { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// Built once into a file: production is a static export (no server).
export const dynamic = "force-static";

// Single source for the canonical base — layout.tsx `metadataBase`,
// app/sitemap.ts and this file all read it. Preview deploys override via
// NEXT_PUBLIC_SITE_URL.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? SITE.url;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
