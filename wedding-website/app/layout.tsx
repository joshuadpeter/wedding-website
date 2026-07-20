import { Playfair_Display, Inter, Cormorant_Garamond } from "next/font/google";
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

export const metadata = {
  title: "Joshua & Sasha — October 10, 2026",
  description:
    "Join us as we celebrate the wedding of Joshua and Sasha on October 10, 2026. View event details, RSVP, and more.",
  openGraph: {
    title: "Joshua & Sasha — Our Wedding",
    description: "We're getting married! October 10, 2026",
    type: "website",
  },
};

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
