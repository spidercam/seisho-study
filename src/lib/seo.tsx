import type { Metadata } from "next";
import { SITE_URL, withBasePath } from "@/lib/site";

export const SITE_NAME = "Seisho Study";
export const SITE_MODIFIED = new Date().toISOString().slice(0, 10);

export const CREATOR_PERSON = {
  "@type": "Person",
  "@id": "https://cammorgan.com/#person",
  name: "Cameron Morgan",
  url: "https://cammorgan.com/",
} as const;

export const OG_IMAGE = {
  url: `${SITE_URL}${withBasePath("/og-image.png")}`,
  width: 1200,
  height: 630,
  alt: "Seisho Study — Classical Japanese (文語訳聖書) & English Parallel Bible",
};

export function buildMetadata({
  title,
  description,
  canonical,
  type = "website",
  keywords,
}: {
  title: string;
  description: string;
  canonical: string;
  type?: "website" | "article";
  keywords?: string[];
}): Metadata {
  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      locale: "en_US",
      alternateLocale: ["ja_JP"],
      type,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD serialized from trusted data with '<' escaped
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
