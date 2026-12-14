import type { MetadataRoute } from "next";
import { robotsTxt } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return robotsTxt(process.env.VERCEL_ENV);
}
