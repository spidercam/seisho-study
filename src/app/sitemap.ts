import type { MetadataRoute } from "next";
import { getVerseCounts } from "@/lib/book";
import { bookNames, chapterPath } from "@/lib/chapter";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const verseCounts = getVerseCounts();
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/books/`,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/support/`,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  for (const book of bookNames) {
    const chapters = verseCounts[book].length;
    for (let ch = 1; ch <= chapters; ch++) {
      const pathname = chapterPath(book, ch);
      entries.push({
        url: `${SITE_URL}${pathname}`,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  return entries;
}
