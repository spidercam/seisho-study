import type { MetadataRoute } from "next";
import { SITE_URL, withBasePath } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: withBasePath("/"),
      disallow: withBasePath("/data/"),
    },
    sitemap: `${SITE_URL}${withBasePath("/sitemap.xml")}`,
  };
}
