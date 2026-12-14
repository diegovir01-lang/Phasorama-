import type { MetadataRoute } from "next";
import { legalLive } from "@/lib/legal";
import { sitemapEntries } from "@/lib/sitemap";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(legalLive(process.env.VERCEL_ENV));
}
