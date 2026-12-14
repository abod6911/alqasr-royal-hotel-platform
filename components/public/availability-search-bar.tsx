"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Search, Users } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AvailabilitySearchBar({
  locale,
  initialCheckIn,
  initialCheckOut,
  initialAdults = 2,
  initialChildren = 0,
  variant = "hero",
}: {
  locale: Locale;
  initialCheckIn: string;
  initialCheckOut: string;
  initialAdults?: number;
  initialChildren?: number;
  variant?: "hero" | "compact";
}) {
  const router = useRouter();
  const t = getDictionary(locale);
  const todayIso = getTodayIso();

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [adults, setAdults] = useState(initialAdults);
  const [children, setChildren] = useState(initialChildren);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checkIn || !checkOut || checkOut <= checkIn || checkIn < todayIso) {
      setError(t.searchInvalidDates);
      return;
    }
    setError(null);
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      adults: String(adults),
      children: String(children),
    });
    router.push(`/rooms?${params.toString()}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] ${
        variant === "hero" ? "p-4 shadow-xl shadow-black/5 sm:p-5" : "p-4 shadow-sm"
      }`}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <label className="block space-y-1.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#5A5A5A]">
            <Calendar className="h-3.5 w-3.5 text-[#C5A059]" />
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
              setError(null);
            }}
            required
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212] tabular-nums focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#5A5A5A]">
            <Calendar className="h-3.5 w-3.5 text-[#C5A059]" />
            {t.searchCheckOut}
          </span>
          <input
            type="date"
            min={checkIn || todayIso}
            value={checkOut}
            onChange={(e) => {
              setCheckOut(e.target.value);
              setError(null);
            }}
            required
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212] tabular-nums focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#5A5A5A]">
            <Users className="h-3.5 w-3.5 text-[#C5A059]" />
            {t.searchAdults}
          </span>
          <select
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212] tabular-nums focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#5A5A5A]">
            <Users className="h-3.5 w-3.5 text-[#C5A059]" />
            {t.searchChildren}
          </span>
          <select
            value={children}
            onChange={(e) => setChildren(Number(e.target.value))}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212] tabular-nums focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          className="inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary,#121212)] px-5 text-sm font-medium text-[var(--brand-primary-fg,#FAF8F5)] transition-opacity hover:opacity-90"
        >
          <Search className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
          <span>{t.searchSubmit}</span>
        </button>
      </div>

      {error ? (
        <p className="mt-3 text-xs font-medium text-rose-700">{error}</p>
      ) : null}
    </form>
  );
}
