import type { Metadata, Viewport } from "next";
import { SwRegister } from "@/components/sw-register";
import { ThemeProvider } from "@/components/theme-provider";
import { OG_IMAGE, SITE_NAME } from "@/lib/seo";
import { SITE_URL, withBasePath } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: "Seisho Study — Classical Japanese Bible (文語訳聖書) & KJV/BSB",
  description:
    "Read the complete classical Japanese Bible (文語訳聖書 — Meiji 1880 & Taishō 1917) verse by verse alongside the King James Version or Berean Standard Bible.",
  icons: {
    icon: [
      { url: withBasePath("/icon.svg"), type: "image/svg+xml" },
      {
        url: withBasePath("/icon-192.png"),
        sizes: "192x192",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: withBasePath("/apple-touch-icon.png"),
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    alternateLocale: ["ja_JP"],
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    images: [OG_IMAGE.url],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7f6" },
    { media: "(prefers-color-scheme: dark)", color: "#12192f" },
  ],
};

// Synchronously apply saved reading preferences on <html> before first paint
// to prevent layout shift and avoid downloading the wrong serif/sans font.
const PREFERENCE_INIT_SCRIPT = `(function(){try{var d=document.documentElement.dataset,m=[["seisho-study-font-step-v2","bungo-yomi-font-step-v2","fontStep"],["seisho-study-font-face","bungo-yomi-font-face","fontFace"],["seisho-study-show-english","bungo-yomi-show-kjv","english"],["seisho-study-show-furigana","bungo-yomi-show-furigana","furigana"],["seisho-study-show-gloss-hints","bungo-yomi-show-gloss-hints","glossHints"],["seisho-study-vertical-ja","","vertical"],["seisho-study-translation","bungo-yomi-translation",""]];for(var i=0;i<m.length;i++){var k=m[i][0],l=m[i][1],a=m[i][2],v=localStorage.getItem(k);if(v===null&&l){var lv=localStorage.getItem(l);if(lv!==null){v=lv;localStorage.setItem(k,lv);localStorage.removeItem(l);}}if(a&&v!==null){if(a==="fontStep"){var n=Number(v);if(n>=0&&n<=3&&Math.floor(n)===n)d[a]=String(n);}else if(a==="fontFace"){if(v==="serif"||v==="sans")d[a]=v;}else if(a==="vertical"){if(v==="true")d[a]="true";}else if(v==="false"){d[a]="false";}}}}catch(e){}})();`;

const CF_BEACON = JSON.stringify({
  token: "d8b6c547ef5a4f5bae32285988f949b2", // gitleaks:allow
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCE_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          {children}
          <SwRegister />
        </ThemeProvider>
        <script
          defer
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={CF_BEACON}
        />
      </body>
    </html>
  );
}
