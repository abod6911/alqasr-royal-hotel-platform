"use client";

import React, { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function HotelDirectoryCard({
  locale,
  checkInTime,
  checkOutTime,
  directoryInfo,
}: {
  locale: Locale;
  checkInTime: string;
  checkOutTime: string;
  directoryInfo: Record<string, string>;
}) {
  const t = getDictionary(locale);
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 text-start"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
            <BookOpen className="h-4 w-4" />
          </span>
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.roomDirectoryTitle}
          </h2>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-[#5A5A5A]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#5A5A5A]" />
        )}
      </button>

      {open ? (
        <dl className="mt-4 grid gap-3 border-t border-[#E8E3DC] pt-4 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3">
            <dt className="text-[#5A5A5A]">{t.roomBreakfastHours}</dt>
            <dd className="mt-0.5 font-semibold text-[#121212] tabular-nums">
              {directoryInfo.breakfastHours ?? "06:30 - 10:30"}
            </dd>
          </div>
          <div className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3">
            <dt className="text-[#5A5A5A]">{t.roomSpaHours}</dt>
            <dd className="mt-0.5 font-semibold text-[#121212] tabular-nums">
              {directoryInfo.spaHours ?? "09:00 - 23:00"}
            </dd>
          </div>
          <div className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3">
            <dt className="text-[#5A5A5A]">{t.footerHoursTitle}</dt>
            <dd className="mt-0.5 font-semibold text-[#121212] tabular-nums">
              {checkInTime} / {checkOutTime}
            </dd>
          </div>
          <div className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3">
            <dt className="text-[#5A5A5A]">{t.roomExtensions}</dt>
            <dd className="mt-0.5 font-semibold text-[#121212] tabular-nums">
              Reception #{directoryInfo.conciergeExtension ?? "100"} · Dining #
              {directoryInfo.roomServiceExtension ?? "200"}
            </dd>
          </div>
        </dl>
      ) : null}
    </section>
  );
}
