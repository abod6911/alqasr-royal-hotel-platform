"use client";

import React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import type { PublicHotelSettings } from "@/lib/public/types";

export function SiteFooter({
  locale,
  hotel: initialHotel,
}: {
  locale: Locale;
  hotel: PublicHotelSettings;
}) {
  const liveHotel = useLiveHotelSettings();
  const hotel = liveHotel.nameAr ? liveHotel : initialHotel;
  const t = getDictionary(locale);
  const hotelName = locale === "ar" ? hotel.nameAr : hotel.nameEn;
  const address = locale === "ar" ? hotel.addressAr : hotel.addressEn;
  const tagline = locale === "ar" ? hotel.taglineAr : hotel.taglineEn;

  return (
    <footer className="no-print border-t border-[#E8E3DC] bg-[#FFFFFF] text-[#121212]">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:grid-cols-3 sm:px-8">
        <div className="space-y-2.5">
          <p className="font-editorial text-xl font-semibold text-[#121212]">
            {hotelName}
          </p>
          <p className="text-sm leading-relaxed text-[#5A5A5A]">{tagline}</p>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--brand-accent,#C5A059)]">
            {t.footerContactTitle}
          </p>
          <ul className="space-y-1.5 text-sm text-[#5A5A5A]">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent,#C5A059)]" />
              <span>{address}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-[var(--brand-accent,#C5A059)]" />
              <span dir="ltr" className="tabular-nums">
                {hotel.contactPhone}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-[var(--brand-accent,#C5A059)]" />
              <span>{hotel.contactEmail}</span>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--brand-accent,#C5A059)]">
            {t.footerHoursTitle}
          </p>
          <div className="space-y-1 text-sm text-[#5A5A5A]">
            <p className="tabular-nums">
              {locale === "ar"
                ? `تسجيل الوصول: ${hotel.checkInTime}`
                : `Check-in: ${hotel.checkInTime}`}
            </p>
            <p className="tabular-nums">
              {locale === "ar"
                ? `المغادرة: ${hotel.checkOutTime}`
                : `Check-out: ${hotel.checkOutTime}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-4 pt-2 text-xs">
            <Link
              href="/booking"
              className="text-[#5A5A5A] underline-offset-4 hover:text-[#121212] hover:underline"
            >
              {t.navFindBooking}
            </Link>
            <Link
              href="/login"
              className="text-[#5A5A5A] underline-offset-4 hover:text-[#121212] hover:underline"
            >
              {t.footerStaffAccess}
            </Link>
            {hotel.customization?.mapsUrl ? (
              <a
                href={hotel.customization.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#5A5A5A] underline-offset-4 hover:text-[#121212] hover:underline"
              >
                {locale === "ar" ? "الخريطة" : "Map"}
              </a>
            ) : null}
            {hotel.customization?.instagramUrl ? (
              <a
                href={hotel.customization.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#5A5A5A] underline-offset-4 hover:text-[#121212] hover:underline"
              >
                Instagram
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <div className="border-t border-[#E8E3DC] bg-[#FAF8F5]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs text-[#5A5A5A] sm:px-8">
          <p>{hotelName}</p>
          <span className="font-medium tabular-nums text-[var(--brand-accent,#C5A059)]">
            {hotel.currency}
          </span>
        </div>
      </div>
    </footer>
  );
}
