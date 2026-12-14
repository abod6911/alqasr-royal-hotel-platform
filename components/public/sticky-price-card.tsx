"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, CheckCircle2, ShieldAlert } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveHotelSettings } from "@/lib/live-config/client";
import type { StayPriceBreakdown } from "@/services/pricing.service";

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export function StickyPriceCard({
  roomId,
  maxAdults,
  maxChildren,
  locale,
  currency: initialCurrency,
  initialCheckIn,
  initialCheckOut,
  initialAdults,
  initialChildren,
  initialBreakdown,
  initialAvailable,
  initialRemaining,
}: {
  roomId: string;
  maxAdults: number;
  maxChildren: number;
  locale: Locale;
  currency: string;
  initialCheckIn: string;
  initialCheckOut: string;
  initialAdults: number;
  initialChildren: number;
  initialBreakdown: StayPriceBreakdown;
  initialAvailable: boolean;
  initialRemaining: number | null;
}) {
  const liveHotel = useLiveHotelSettings();
  const currency = liveHotel.currency || initialCurrency;
  const t = getDictionary(locale);
  const todayIso = getTodayIso();

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [adults, setAdults] = useState(Math.min(initialAdults, maxAdults));
  const [children, setChildren] = useState(Math.min(initialChildren, maxChildren));
  const [breakdown, setBreakdown] = useState<StayPriceBreakdown>(initialBreakdown);
  const [available, setAvailable] = useState(initialAvailable);
  const [remaining, setRemaining] = useState<number | null>(initialRemaining);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return;
    let active = true;
    setLoading(true);

    const qs = new URLSearchParams({
      roomTypeId: roomId,
      checkIn,
      checkOut,
      adults: String(adults),
      children: String(children),
    });

    fetch(`/api/rooms/availability?${qs.toString()}`)
      .then((res) => res.json())
      .then(
        (data: {
          ok?: boolean;
          rooms?: Array<{
            available: boolean;
            remainingRooms: number | null;
            quote: StayPriceBreakdown;
          }>;
        }) => {
          if (!active || !data.ok || !data.rooms?.[0]) return;
          setAvailable(data.rooms[0].available);
          setRemaining(data.rooms[0].remainingRooms);
          setBreakdown(data.rooms[0].quote);
        }
      )
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [roomId, checkIn, checkOut, adults, children]);

  const checkoutHref = `/checkout?${new URLSearchParams({
    roomTypeId: roomId,
    checkIn,
    checkOut,
    adults: String(adults),
    children: String(children),
  }).toString()}`;

  return (
    <aside className="sticky top-24 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6 shadow-sm">
      <div className="flex items-baseline justify-between border-b border-[#E8E3DC] pb-4">
        <div>
          <span className="text-2xl font-semibold text-[#121212] tabular-nums">
            {formatCurrency(breakdown.nightlyRate, currency, locale)}
          </span>
          <span className="ms-1.5 text-xs text-[#5A5A5A]">/ {t.perNight}</span>
        </div>

        {remaining !== null ? (
          available ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#121212] tabular-nums">
              <CheckCircle2 className="h-3 w-3 text-[#C5A059]" />
              {t.roomsLeft.replace("{count}", String(remaining))}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-800">
              <ShieldAlert className="h-3 w-3" />
              {t.soldOut}
            </span>
          )
        ) : null}
      </div>

      <div className="mt-4 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5A5A]">
          {t.stickyPriceTitle}
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="flex items-center gap-1 text-[11px] text-[#5A5A5A]">
              <Calendar className="h-3 w-3 text-[#C5A059]" />
              {t.searchCheckIn}
            </span>
            <input
              type="date"
              min={todayIso}
              value={checkIn}
              onChange={(e) => {
                const nextIn = e.target.value;
                setCheckIn(nextIn);
                if (nextIn && checkOut <= nextIn) {
                  const d = new Date(`${nextIn}T00:00:00Z`);
                  d.setUTCDate(d.getUTCDate() + 1);
                  setCheckOut(d.toISOString().slice(0, 10));
                }
              }}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#121212] tabular-nums focus:border-[#C5A059] focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="flex items-center gap-1 text-[11px] text-[#5A5A5A]">
              <Calendar className="h-3 w-3 text-[#C5A059]" />
              {t.searchCheckOut}
            </span>
            <input
              type="date"
              min={checkIn || todayIso}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#121212] tabular-nums focus:border-[#C5A059] focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] text-[#5A5A5A]">{t.searchAdults}</span>
            <select
              value={adults}
              onChange={(e) => setAdults(Number(e.target.value))}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#121212] tabular-nums focus:border-[#C5A059] focus:outline-none"
            >
              {Array.from({ length: maxAdults }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#5A5A5A]">{t.searchChildren}</span>
            <select
              value={children}
              onChange={(e) => setChildren(Number(e.target.value))}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#121212] tabular-nums focus:border-[#C5A059] focus:outline-none"
            >
              {Array.from({ length: maxChildren + 1 }, (_, i) => i).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <dl className="mt-5 space-y-2.5 border-t border-[#E8E3DC] pt-4 text-sm">
        <div className="flex items-center justify-between text-[#5A5A5A]">
          <dt>
            {formatCurrency(breakdown.nightlyRate, currency, locale)} ×{" "}
            <span className="tabular-nums">{breakdown.nights}</span>{" "}
            {t.nightsCountLabel}
          </dt>
          <dd className="font-medium text-[#121212] tabular-nums">
            {formatCurrency(breakdown.roomSubtotal, currency, locale)}
          </dd>
        </div>

        <div className="flex items-center justify-between text-[#5A5A5A]">
          <dt>{t.municipalityFeeLabel}</dt>
          <dd className="tabular-nums">
            {formatCurrency(breakdown.municipalityFee, currency, locale)}
          </dd>
        </div>

        <div className="flex items-center justify-between text-[#5A5A5A]">
          <dt>{t.vatLabel}</dt>
          <dd className="tabular-nums">
            {formatCurrency(breakdown.vatAmount, currency, locale)}
          </dd>
        </div>

        <div className="flex items-center justify-between border-t border-[#E8E3DC] pt-3 text-base font-semibold text-[#121212]">
          <dt>{t.totalAmountLabel}</dt>
          <dd className="tabular-nums">
            {formatCurrency(breakdown.totalAmount, currency, locale)}
          </dd>
        </div>
      </dl>

      <p className="mt-2 text-[11px] text-[#5A5A5A]">{t.taxesIncludedNote}</p>

      <div className="mt-5">
        {loading ? (
          <div className="flex w-full items-center justify-center rounded-full border border-[#E8E3DC] bg-[#FAF8F5] py-3 text-xs font-medium text-[#5A5A5A]">
            {t.checkingAvailability}
          </div>
        ) : available ? (
          <Link
            href={checkoutHref}
            className="flex w-full items-center justify-center rounded-full bg-[var(--brand-primary,#121212)] px-6 py-3.5 text-sm font-medium text-[var(--brand-primary-fg,#FAF8F5)] transition-opacity hover:opacity-90"
          >
            {t.proceedToCheckout}
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="flex w-full cursor-not-allowed items-center justify-center rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-6 py-3.5 text-sm font-medium text-[#5A5A5A]"
          >
            {t.unavailableForDates}
          </button>
        )}
      </div>
    </aside>
  );
}
