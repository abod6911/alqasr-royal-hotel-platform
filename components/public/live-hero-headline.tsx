"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Compass, ShieldCheck, Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import type { PublicHotelSettings, PublicRoomTypeItem } from "@/lib/public/types";
import { RoomCard } from "./room-card";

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
  const custom = hotel.customization;
  const isAr = locale === "ar";

  const title = isAr ? hotel.nameAr : hotel.nameEn;
  const tagline = isAr ? hotel.taglineAr : hotel.taglineEn;
  const heroEyebrow = isAr
    ? custom?.heroEyebrowAr || eyebrow
    : custom?.heroEyebrowEn || eyebrow;

  return (
    <div className="animate-fade-up max-w-2xl space-y-3.5 text-[#FAF8F5]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--brand-accent,#C5A059)] sm:text-xs">
        {heroEyebrow}
      </p>
      <h1 className="font-editorial text-3xl font-semibold leading-tight sm:text-5xl">
        {title}
      </h1>
      <p className="max-w-xl text-sm leading-relaxed text-[#FAF8F5]/88 sm:text-base">
        {tagline}
      </p>
    </div>
  );
}

export function LiveHighlightsAndRooms({
  locale,
  hotel: initialHotel,
  rooms,
  defaults,
}: {
  locale: Locale;
  hotel: PublicHotelSettings;
  rooms: PublicRoomTypeItem[];
  defaults: { checkInDate: string; checkOutDate: string };
}) {
  const liveHotel = useLiveHotelSettings();
  const hotel = liveHotel.nameAr ? liveHotel : initialHotel;
  const custom = hotel.customization;
  const isAr = locale === "ar";
  const t = getDictionary(locale);
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const highlights = [
    {
      icon: Compass,
      title: isAr ? custom.highlight1TitleAr : custom.highlight1TitleEn,
      body: isAr ? custom.highlight1BodyAr : custom.highlight1BodyEn,
    },
    {
      icon: ShieldCheck,
      title: isAr ? custom.highlight2TitleAr : custom.highlight2TitleEn,
      body: isAr ? custom.highlight2BodyAr : custom.highlight2BodyEn,
    },
    {
      icon: Sparkles,
      title: isAr ? custom.highlight3TitleAr : custom.highlight3TitleEn,
      body: isAr ? custom.highlight3BodyAr : custom.highlight3BodyEn,
    },
  ];

  const featuredHeading = isAr
    ? custom.featuredTitleAr || t.featuredTitle
    : custom.featuredTitleEn || t.featuredTitle;

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-12">
        <div className="grid gap-6 border-b border-[#E8E3DC] pb-10 md:grid-cols-3 md:gap-8">
          {highlights.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="animate-fade-up flex items-start gap-3.5 rounded-2xl border border-transparent p-2 transition-colors hover:border-[#E8E3DC] hover:bg-[#FFFFFF]/70"
                style={{ animationDelay: `${idx * 70}ms` }}
              >
                <span
                  className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-[#FFFFFF] shadow-xs"
                  style={{
                    borderColor:
                      "color-mix(in srgb, var(--brand-accent, #C5A059) 45%, transparent)",
                    color: "var(--brand-accent, #C5A059)",
                  }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-editorial text-base font-semibold text-[#121212]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#5A5A5A] sm:text-sm">
                    {item.body}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-accent,#C5A059)] sm:text-xs">
              {t.featuredEyebrow}
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-[#121212] sm:text-3xl">
              {featuredHeading}
            </h2>
          </div>

          <Link
            href="/rooms"
            className="btn-brand-outline inline-flex min-h-[42px] items-center gap-2 px-5 py-2 text-xs font-medium"
          >
            <span>{t.viewAllSuites}</span>
            <ArrowIcon className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
          </Link>
        </div>

        <div className="grid gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              locale={locale}
              currency={hotel.currency}
              searchQuery={{
                checkIn: defaults.checkInDate,
                checkOut: defaults.checkOutDate,
                adults: 2,
                children: 0,
              }}
            />
          ))}
        </div>
      </section>
    </>
  );
}
