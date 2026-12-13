"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Radio, Search } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import {
  formatCurrency,
  formatDateLocalized,
  getDictionary,
} from "@/lib/i18n/dictionaries";
import {
  GuestDetailDrawer,
  type AvailablePhysicalRoom,
  type ReceptionBookingRow,
} from "./guest-detail-drawer";
import { OperationalStatusBadge } from "./status-badges";
import { WelcomeSlipModal, type WelcomeSlipData } from "./welcome-slip-modal";

type FilterKey = "ALL" | "TODAY_ARRIVALS" | "UNPAID" | "PAID" | "CHECKED_IN";

export function ReservationsBoard({
  locale,
  currency,
}: {
  locale: Locale;
  currency: string;
}) {
  const t = getDictionary(locale);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [bookings, setBookings] = useState<ReceptionBookingRow[]>([]);
  const [availableByType, setAvailableByType] = useState<
    Record<string, AvailablePhysicalRoom[]>
  >({});
  const [summary, setSummary] = useState({
    todayArrivalsCount: 0,
    unpaidCount: 0,
    checkedInCount: 0,
    availableRoomsCount: 0,
  });
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [welcomeSlip, setWelcomeSlip] = useState<WelcomeSlipData | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  const fetchBookings = useCallback(async () => {
    const params = new URLSearchParams({ filter });
    if (query.trim()) params.set("q", query.trim());

    const res = await fetch(`/api/reception/bookings?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      ok?: boolean;
      summary?: typeof summary;
      availableRoomsByType?: Record<string, AvailablePhysicalRoom[]>;
      bookings?: ReceptionBookingRow[];
    };
    if (data.ok && data.bookings) {
      setBookings(data.bookings);
      if (data.summary) setSummary(data.summary);
      if (data.availableRoomsByType)
        setAvailableByType(data.availableRoomsByType);
    }
  }, [filter, query]);

  useEffect(() => {
    void fetchBookings();
  }, [fetchBookings]);

  useEffect(() => {
    const es = new EventSource("/api/reception/stream");
    es.onopen = () => setLiveConnected(true);
    es.onmessage = () => {
      void fetchBookings();
    };
    es.onerror = () => setLiveConnected(false);

    const poll = setInterval(() => {
      void fetchBookings();
    }, 8000);

    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [fetchBookings]);

  const selectedBooking =
    bookings.find((b) => b.id === selectedBookingId) ?? null;

  const filters: Array<{ key: FilterKey; label: string }> = [
    { key: "ALL", label: t.recFilterAll },
    { key: "TODAY_ARRIVALS", label: t.recFilterArrivals },
    { key: "UNPAID", label: t.recFilterUnpaid },
    { key: "PAID", label: t.recFilterPaid },
    { key: "CHECKED_IN", label: t.recFilterCheckedIn },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Summary Bar */}
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: t.recKpiArrivals, val: summary.todayArrivalsCount },
          { label: t.recKpiUnpaid, val: summary.unpaidCount },
          { label: t.recKpiCheckedIn, val: summary.checkedInCount },
          { label: t.recKpiAvailRooms, val: summary.availableRoomsCount },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-4"
          >
            <p className="text-xs text-[#5A5A5A]">{kpi.label}</p>
            <p className="mt-1 text-2xl font-semibold text-[#121212] tabular-nums">
              {kpi.val}
            </p>
          </div>
        ))}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-4">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C5A059]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.recSearchPlaceholder}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] py-2 ps-9 pe-3 text-sm text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                filter === f.key
                  ? "bg-[#121212] text-[#FAF8F5]"
                  : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A] hover:text-[#121212]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            liveConnected
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A]"
          }`}
        >
          <Radio className="h-3 w-3" />
          <span>{t.recLiveConnected}</span>
        </span>
      </div>

      {/* High-Scannability Reservations Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF]">
        <table className="w-full text-start text-sm">
          <thead>
            <tr className="border-b border-[#E8E3DC] bg-[#FAF8F5] text-xs font-medium text-[#5A5A5A]">
              <th className="px-4 py-3 text-start">{t.recColRef}</th>
              <th className="px-4 py-3 text-start">{t.recColGuest}</th>
              <th className="px-4 py-3 text-start">{t.recColSuiteDates}</th>
              <th className="px-4 py-3 text-start">{t.recColStatus}</th>
              <th className="px-4 py-3 text-start">{t.recColTotal}</th>
              <th className="px-4 py-3 text-end">{t.recColAction}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E3DC]">
            {bookings.map((b) => (
              <tr
                key={b.id}
                onClick={() => setSelectedBookingId(b.id)}
                className="cursor-pointer transition-colors hover:bg-[#FAF8F5]"
              >
                <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#121212]">
                  {b.bookingRef}
                  {b.assignedRoom ? (
                    <span className="mt-1 block font-sans text-[11px] text-[#C5A059]">
                      #{b.assignedRoom.roomNumber}
                    </span>
                  ) : null}
                </td>

                <td className="px-4 py-3.5">
                  <p className="font-medium text-[#121212]">{b.guestFullName}</p>
                  <p dir="ltr" className="text-start text-xs text-[#5A5A5A] tabular-nums">
                    {b.guestPhone}
                  </p>
                </td>

                <td className="px-4 py-3.5 text-xs">
                  <p className="font-medium text-[#121212]">
                    {locale === "ar" ? b.roomType.nameAr : b.roomType.nameEn}
                  </p>
                  <p className="text-[#5A5A5A] tabular-nums">
                    {formatDateLocalized(b.checkInDate, locale)} →{" "}
                    {formatDateLocalized(b.checkOutDate, locale)}
                  </p>
                </td>

                <td className="px-4 py-3.5">
                  <OperationalStatusBadge
                    bookingStatus={b.bookingStatus}
                    paymentStatus={b.paymentStatus}
                    locale={locale}
                  />
                </td>

                <td className="px-4 py-3.5 text-xs font-semibold text-[#121212] tabular-nums">
                  {formatCurrency(b.totalAmount, currency, locale)}
                </td>

                <td className="px-4 py-3.5 text-end">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedBookingId(b.id);
                    }}
                    className="rounded-full border border-[#E8E3DC] px-3.5 py-1.5 text-xs font-medium text-[#121212] hover:border-[#121212]"
                  >
                    {t.recOpenDrawer}
                  </button>
                </td>
              </tr>
            ))}

            {bookings.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-[#5A5A5A]"
                >
                  {t.recNoRequests}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <GuestDetailDrawer
        booking={selectedBooking}
        availableRooms={
          selectedBooking ? availableByType[selectedBooking.roomTypeId] ?? [] : []
        }
        currency={currency}
        locale={locale}
        onClose={() => setSelectedBookingId(null)}
        onMutated={fetchBookings}
        onCheckInSuccess={(slip) => {
          setSelectedBookingId(null);
          setWelcomeSlip(slip);
        }}
      />

      <WelcomeSlipModal
        slip={welcomeSlip}
        locale={locale}
        onClose={() => setWelcomeSlip(null)}
      />
    </div>
  );
}
