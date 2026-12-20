import type { MetadataRoute } from "next";
import { getVerseCounts } from "@/lib/book";
import { bookNames, bookPath, chapterPath } from "@/lib/chapter";
import { SITE_MODIFIED } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

const LAST_MODIFIED = new Date(SITE_MODIFIED);

export default function sitemap(): MetadataRoute.Sitemap {
  const verseCounts = getVerseCounts();
  const lastModified = LAST_MODIFIED;
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified,
    },
    {
      url: `${SITE_URL}/books/`,
      lastModified,
    },
    {
      url: `${SITE_URL}/about/`,
      lastModified,
    },
    {
      url: `${SITE_URL}/support/`,
      lastModified,
    },
  ];

  for (const book of bookNames) {
    entries.push({
      url: `${SITE_URL}${bookPath(book)}`,
      lastModified,
    });
  }

  for (const book of bookNames) {
    const chapters = verseCounts[book].length;
    for (let ch = 1; ch <= chapters; ch++) {
      entries.push({
        url: `${SITE_URL}${chapterPath(book, ch)}`,
        lastModified,
      });
    }
  }

  return entries;
}
