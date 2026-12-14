import type { Metadata } from "next";
import type { CSSProperties } from "react";
import {
  IBM_Plex_Sans_Arabic,
  Inter,
  Playfair_Display,
} from "next/font/google";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import { FeatureFlagsProvider } from "@/lib/feature-flags/client";
import { getDirection, getLocaleFromCookies } from "@/lib/i18n/config";
import { LiveSiteConfigProvider } from "@/lib/live-config/client";
import {
  computeContrastForeground,
  resolveButtonRadiusCss,
} from "@/lib/live-config/theme";
import { getPublicHotelSettings } from "@/lib/public/catalog";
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

export async function generateMetadata(): Promise<Metadata> {
  const hotel = await getPublicHotelSettings();
  return {
    title: `${hotel.nameAr} | ${hotel.nameEn}`,
    description: hotel.taglineEn,
  };
}

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, flags, hotel] = await Promise.all([
    getLocaleFromCookies(),
    getAllFeatureFlags(),
    getPublicHotelSettings(),
  ]);
  const dir = getDirection(locale);
  const brandPrimary = hotel.primaryColor || "#121212";
  const brandAccent = hotel.accentColor || "#C5A059";
  const brandFg = computeContrastForeground(brandPrimary);
  const brandRadius = resolveButtonRadiusCss(hotel.customization?.buttonRadius);
  const animStyle = hotel.customization?.animationStyle ?? "expressive";

  const rootStyle = {
    "--brand-primary": brandPrimary,
    "--brand-accent": brandAccent,
    "--brand-primary-fg": brandFg,
    "--brand-radius": brandRadius,
  } as CSSProperties;

  return (
    <html
      lang={locale}
      dir={dir}
      data-anim={animStyle}
      style={rootStyle}
      className={`${arabicFont.variable} ${latinFont.variable} ${editorialSerif.variable}`}
    >
      <body className="min-h-screen bg-[#FAF8F5] text-[#121212] antialiased selection:bg-[#C5A059]/20 selection:text-[#121212]">
        <LiveSiteConfigProvider initialHotel={hotel} initialFlags={flags}>
          <FeatureFlagsProvider flags={flags}>{children}</FeatureFlagsProvider>
        </LiveSiteConfigProvider>
      </body>
    </html>
  );
}
