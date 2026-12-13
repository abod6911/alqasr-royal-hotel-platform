import type { Metadata } from "next";
import {
  IBM_Plex_Sans_Arabic,
  Inter,
  Playfair_Display,
} from "next/font/google";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import { FeatureFlagsProvider } from "@/lib/feature-flags/client";
import { getDirection, getLocaleFromCookies } from "@/lib/i18n/config";
import "./globals.css";

const arabicFont = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
});

const latinFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-latin",
});

const editorialSerif = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "فندق القصر الملكي | Al-Qasr Royal Hotel — Riyadh",
  description:
    "Quiet-luxury Saudi hospitality in the heart of Riyadh. Direct reservations, real-time suite availability, and instant confirmation.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, flags] = await Promise.all([
    getLocaleFromCookies(),
    getAllFeatureFlags(),
  ]);
  const dir = getDirection(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${arabicFont.variable} ${latinFont.variable} ${editorialSerif.variable}`}
    >
      <body className="min-h-screen bg-[#FAF8F5] text-[#121212] antialiased selection:bg-[#C5A059]/20 selection:text-[#121212]">
        <FeatureFlagsProvider flags={flags}>{children}</FeatureFlagsProvider>
      </body>
    </html>
  );
}
