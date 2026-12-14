"use client";

import React from "react";
import type { Locale } from "@/lib/i18n/config";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import type { PublicHotelSettings } from "@/lib/public/types";

export function LiveHeroHeadline({
  locale,
  hotel: initialHotel,
  eyebrow,
}: {
  locale: Locale;
  hotel: PublicHotelSettings;
  eyebrow: string;
}) {
  const liveHotel = useLiveHotelSettings();
  const hotel = liveHotel.nameAr ? liveHotel : initialHotel;
  const title = locale === "ar" ? hotel.nameAr : hotel.nameEn;
  const tagline = locale === "ar" ? hotel.taglineAr : hotel.taglineEn;

  return (
    <div className="max-w-2xl space-y-4 text-[#FAF8F5]">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-accent,#C5A059)]">
        {eyebrow}
      </p>
      <h1 className="font-editorial text-3xl font-semibold leading-tight sm:text-5xl">
        {title}
      </h1>
      <p className="max-w-xl text-sm leading-relaxed text-[#FAF8F5]/85 sm:text-base">
        {tagline}
      </p>
    </div>
  );
}
