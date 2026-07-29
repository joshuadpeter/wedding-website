import type { Metadata } from "next";
import { Playfair_Display, Inter, Cormorant_Garamond } from "next/font/google";
import { getWeddingMeta } from "@/lib/wedding-meta";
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
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const title = weddingDate ? `${coupleNames} — ${weddingDate}` : coupleNames;
  const description = `Join us as we celebrate the wedding of ${partner1} and ${partner2}${weddingDate ? ` on ${weddingDate}` : ''}. View event details, RSVP, and more.`;

  return {
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    title,
    description,
    openGraph: {
      title: `${coupleNames} — Our Wedding`,
      description: weddingDate ? `We're getting married! ${weddingDate}` : "We're getting married!",
      type: "website",
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${playfairDisplay.variable} ${inter.variable} ${cormorantGaramond.variable}`}
    >
      <head>
        <meta name="theme-color" content="#d6e4ef" />
      </head>
      <body>{children}</body>
    </html>
  );
}
