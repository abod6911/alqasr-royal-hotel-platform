"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building2, Menu, X } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import type { PublicHotelSettings } from "@/lib/public/types";
import { LocaleSwitcher } from "@/components/public/locale-switcher";

export function SiteHeader({
  locale,
  hotel: initialHotel,
}: {
  locale: Locale;
  hotel: PublicHotelSettings;
}) {
  const liveHotel = useLiveHotelSettings();
  const hotel = liveHotel.nameAr ? liveHotel : initialHotel;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const t = getDictionary(locale);
  const hotelName = locale === "ar" ? hotel.nameAr : hotel.nameEn;
  const hotelCity = locale === "ar" ? hotel.cityAr : hotel.cityEn;
  const ctaLabel =
    locale === "ar"
      ? hotel.customization?.heroCtaLabelAr || t.navBookNow
      : hotel.customization?.heroCtaLabelEn || t.navBookNow;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#E8E3DC]/90 bg-[#FAF8F5]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-3.5">
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2.5 focus:outline-none sm:gap-3"
        >
          {hotel.logoUrl && !logoError ? (
            <img
              src={hotel.logoUrl}
              alt={hotelName}
              onError={() => setLogoError(true)}
              className="h-9 w-9 shrink-0 rounded-full border border-[#E8E3DC] bg-white object-cover sm:h-10 sm:w-10"
            />
          ) : (
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-[#FFFFFF] transition-transform duration-200 group-hover:scale-105 sm:h-10 sm:w-10"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--brand-accent, #C5A059) 45%, transparent)",
                color: "var(--brand-accent, #C5A059)",
              }}
            >
              <Building2 className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="font-editorial truncate text-sm font-semibold tracking-tight text-[#121212] sm:text-lg">
              {hotelName}
            </p>
            <p className="truncate text-[10px] tracking-wide text-[#5A5A5A] sm:text-[11px]">
              {hotelCity}
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-4 md:flex">
          <Link
            href="/rooms"
            className="text-sm font-medium text-[#5A5A5A] transition-colors hover:text-[#121212]"
          >
            {t.navSuites}
          </Link>
          <Link
            href="/booking"
            className="text-sm font-medium text-[#5A5A5A] transition-colors hover:text-[#121212]"
          >
            {t.navFindBooking}
          </Link>
          <Link
            href="/login"
            className="text-xs font-medium text-[#5A5A5A] transition-colors hover:text-[#121212]"
          >
            {t.footerStaffAccess}
          </Link>
          <LocaleSwitcher currentLocale={locale} />
          <Link
            href="/rooms"
            className="btn-brand-primary inline-flex min-h-[40px] items-center px-5 py-2 text-xs font-medium"
          >
            {ctaLabel}
          </Link>
        </nav>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 md:hidden">
          <LocaleSwitcher currentLocale={locale} />
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="btn-brand-outline flex h-10 w-10 items-center justify-center p-0"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Down Drawer */}
      {mobileOpen ? (
        <div className="animate-modal-pop border-t border-[#E8E3DC] bg-[#FFFFFF] px-4 py-4 shadow-lg md:hidden">
          <nav className="flex flex-col gap-2">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-3 text-sm font-medium text-[#121212] transition hover:bg-[#FAF8F5]"
            >
              {locale === "ar" ? "الرئيسية" : "Home"}
            </Link>
            <Link
              href="/rooms"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-3 text-sm font-medium text-[#121212] transition hover:bg-[#FAF8F5]"
            >
              {t.navSuites}
            </Link>
            <Link
              href="/booking"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-3 text-sm font-medium text-[#121212] transition hover:bg-[#FAF8F5]"
            >
              {t.navFindBooking}
            </Link>
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-3 text-sm font-medium text-[#5A5A5A] transition hover:bg-[#FAF8F5] hover:text-[#121212]"
            >
              {t.footerStaffAccess}
            </Link>
            <Link
              href="/rooms"
              onClick={() => setMobileOpen(false)}
              className="btn-brand-primary mt-2 flex min-h-[44px] w-full items-center justify-center px-5 py-2.5 text-sm font-medium"
            >
              {ctaLabel}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
