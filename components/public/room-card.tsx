"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Compass } from "lucide-react";
import { useFeatureFlag } from "@/lib/feature-flags/client";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import type { PublicRoomTypeItem } from "@/lib/public/types";
import { Room360QuickModal } from "./room-panorama-360";

export function RoomCard({
  room,
  locale,
  currency: initialCurrency,
  searchQuery,
  showAvailability = false,
}: {
  room: PublicRoomTypeItem;
  locale: Locale;
  currency: string;
  searchQuery?: {
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
  };
  showAvailability?: boolean;
}) {
  const liveHotel = useLiveHotelSettings();
  const tour360Enabled = useFeatureFlag("enable_360_room_tour");
  const [open360, setOpen360] = useState(false);

  const currency = liveHotel.currency || initialCurrency;
  const t = getDictionary(locale);
  const name = locale === "ar" ? room.nameAr : room.nameEn;
  const description = locale === "ar" ? room.descriptionAr : room.descriptionEn;
  const coverImage = room.images[0] ?? "";

  const qs = searchQuery
    ? `?${new URLSearchParams({
        checkIn: searchQuery.checkIn,
        checkOut: searchQuery.checkOut,
        adults: String(searchQuery.adults),
        children: String(searchQuery.children),
      }).toString()}`
    : "";

  const detailHref = `/rooms/${room.slug}${qs}`;
  const checkoutHref = searchQuery
    ? `/checkout?${new URLSearchParams({
        roomTypeId: room.id,
        checkIn: searchQuery.checkIn,
        checkOut: searchQuery.checkOut,
        adults: String(searchQuery.adults),
        children: String(searchQuery.children),
      }).toString()}`
    : detailHref;

  const canReserve = room.available && room.fitsOccupancy;
  const primaryActionHref = canReserve ? checkoutHref : detailHref;

  return (
    <>
      <article className="animate-fade-up group flex flex-col overflow-hidden rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--brand-accent,#C5A059)]/70 hover:shadow-lg">
        <div className="relative aspect-[16/10] overflow-hidden bg-[#EFECE6]">
          <Link href={detailHref} className="block h-full w-full">
            {coverImage ? (
              <Image
                src={coverImage}
                alt={name}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            ) : null}
          </Link>

          {showAvailability && room.remainingRooms !== null ? (
            <div className="pointer-events-none absolute start-3 top-3">
              {room.available ? (
                <span className="inline-flex items-center rounded-full border border-[#E8E3DC] bg-[#FFFFFF]/92 px-2.5 py-1 text-[11px] font-medium text-[#121212] backdrop-blur-sm tabular-nums">
                  {t.roomsLeft.replace("{count}", String(room.remainingRooms))}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50/95 px-2.5 py-1 text-[11px] font-medium text-rose-800 backdrop-blur-sm">
                  {t.soldOut}
                </span>
              )}
            </div>
          ) : null}

          {tour360Enabled ? (
            <button
              type="button"
              onClick={() => setOpen360(true)}
              className="absolute bottom-3 end-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/25 bg-[#121212]/80 px-3.5 py-1.5 text-[11px] font-medium text-white backdrop-blur-md transition duration-200 hover:scale-105 hover:bg-[#121212] active:scale-95"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
              <span>{locale === "ar" ? "جولة 360°" : "360° View"}</span>
            </button>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col justify-between p-5">
          <div className="space-y-2.5">
            <h3 className="font-editorial text-xl font-semibold text-[#121212]">
              <Link
                href={detailHref}
                className="transition-colors hover:text-[var(--brand-accent,#C5A059)]"
              >
                {name}
              </Link>
            </h3>

            <p className="line-clamp-2 text-xs leading-relaxed text-[#5A5A5A] sm:text-sm">
              {description}
            </p>

            <p className="pt-1 text-xs text-[#5A5A5A] tabular-nums">
              {room.sizeSqm} {t.sqmUnit} · {room.bedType} · {room.maxAdults}{" "}
              {t.adultsLabel}
            </p>

            {showAvailability && !room.fitsOccupancy ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                {t.noRoomsFitOccupancy}
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E8E3DC] pt-4">
            <div>
              <span className="text-base font-semibold text-[#121212] tabular-nums sm:text-lg">
                {formatCurrency(room.basePrice, currency, locale)}
              </span>
              <span className="ms-1 text-[11px] text-[#5A5A5A]">
                / {t.perNight}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={detailHref}
                className="btn-brand-outline inline-flex min-h-[40px] items-center px-3.5 py-2 text-xs font-medium"
              >
                {t.exploreSuite}
              </Link>
              {canReserve ? (
                <Link
                  href={primaryActionHref}
                  className="btn-brand-primary inline-flex min-h-[40px] items-center px-4 py-2 text-xs font-medium"
                >
                  {t.reserveSuite}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </article>

      {tour360Enabled ? (
        <Room360QuickModal
          open={open360}
          onClose={() => setOpen360(false)}
          panoramaUrl={room.panoramaUrl}
          roomTitle={name}
          detailHref={detailHref}
          locale={locale}
        />
      ) : null}
    </>
  );
}
