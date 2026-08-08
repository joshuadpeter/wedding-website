import type { Metadata } from "next";
import { Playfair_Display, Inter, Cormorant_Garamond } from "next/font/google";
import { getWeddingMeta } from "@/lib/wedding-meta";
import { getThemeSettings } from "@/lib/theme";
import { safeHttpsUrl } from "@/lib/safe-url";
import "./globals.css";

const playfairDisplay = Playfair_Display({
  variable: "--font-heading",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-accent",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { partner1, partner2, coupleNames, weddingDate } = await getWeddingMeta();
  const { faviconUrl } = await getThemeSettings();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const title = weddingDate ? `${coupleNames} — ${weddingDate}` : coupleNames;
  const description = `Join us as we celebrate the wedding of ${partner1} and ${partner2}${weddingDate ? ` on ${weddingDate}` : ''}. View event details, RSVP, and more.`;
  const favicon = safeHttpsUrl(faviconUrl);

  return {
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    title,
    description,
    // Invite-only: the couple's names and wedding date should not be findable
    // by searching either of them. Inherited by every route, so /seating and
    // /seating-chart keep their own declarations only for local clarity.
    robots: { index: false, follow: false },
    ...(favicon ? { icons: { icon: favicon } } : {}),
    openGraph: {
      title: `${coupleNames} — Our Wedding`,
      description: weddingDate ? `We're getting married! ${weddingDate}` : "We're getting married!",
      type: "website",
    },
    // Without this the card renders as a thumbnail; the generated share image
    // is 1200x630 and is meant to be shown full width.
    twitter: { card: "summary_large_image" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Optional configurable accent color; derives dark/light shades from the base.
  const { accent } = await getThemeSettings();
  const accentStyle = accent
    ? ({
        ['--color-accent']: accent,
        ['--color-accent-dark']: `color-mix(in srgb, ${accent} 82%, #000)`,
        ['--color-accent-light']: `color-mix(in srgb, ${accent} 22%, #fff)`,
      } as React.CSSProperties)
    : undefined;

  return (
    <html
      lang="en"
      className={`${playfairDisplay.variable} ${inter.variable} ${cormorantGaramond.variable}`}
      style={accentStyle}
    >
      <head>
        <meta name="theme-color" content="#d6e4ef" />
      </head>
      <body>{children}</body>
    </html>
  );
}
