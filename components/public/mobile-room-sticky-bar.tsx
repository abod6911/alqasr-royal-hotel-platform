"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { useFeatureFlag } from "@/lib/feature-flags/client";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import { Room360QuickModal } from "./room-panorama-360";

export function MobileRoomStickyBar({
  roomId,
  roomTitle,
  roomSlug,
  panoramaUrl,
  nightlyRate,
  currency: initialCurrency,
  checkInDate,
  checkOutDate,
  adults,
  childrenCount,
  available,
  locale,
}: {
  roomId: string;
  roomTitle: string;
  roomSlug: string;
  panoramaUrl: string;
  nightlyRate: number;
  currency: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  childrenCount: number;
  available: boolean;
  locale: Locale;
}) {
  const liveHotel = useLiveHotelSettings();
  const tour360Enabled = useFeatureFlag("enable_360_room_tour");
  const [open360, setOpen360] = useState(false);

  const currency = liveHotel.currency || initialCurrency;
  const t = getDictionary(locale);
  const isAr = locale === "ar";

  const checkoutHref = `/checkout?${new URLSearchParams({
    roomTypeId: roomId,
    checkIn: checkInDate,
    checkOut: checkOutDate,
    adults: String(adults),
    children: String(childrenCount),
  }).toString()}`;

  return (
    <>
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#E8E3DC] bg-[#FFFFFF]/95 px-4 py-3 shadow-[0_-8px_24px_-8px_rgba(18,18,18,0.12)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[10px] text-[#5A5A5A]">{t.perNight}</p>
            <p className="truncate text-base font-semibold text-[#121212] tabular-nums">
              {formatCurrency(nightlyRate, currency, locale)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {tour360Enabled ? (
              <button
                type="button"
                onClick={() => setOpen360(true)}
                className="btn-brand-outline inline-flex min-h-[42px] items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
              >
                <Compass className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
                <span>360°</span>
              </button>
            ) : null}

            {available ? (
              <Link
                href={checkoutHref}
                className="btn-brand-primary inline-flex min-h-[42px] items-center justify-center px-5 py-2 text-xs font-medium"
              >
                {isAr ? "احجز الآن" : t.reserveSuite}
              </Link>
            ) : (
              <span className="inline-flex min-h-[42px] items-center rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-4 py-2 text-xs font-medium text-[#5A5A5A]">
                {t.soldOut}
              </span>
            )}
          </div>
        </div>
      </div>

      {tour360Enabled ? (
        <Room360QuickModal
          open={open360}
          onClose={() => setOpen360(false)}
          panoramaUrl={panoramaUrl}
          roomTitle={roomTitle}
          detailHref={`/rooms/${roomSlug}`}
          locale={locale}
        />
      ) : null}
    </>
  );
}
