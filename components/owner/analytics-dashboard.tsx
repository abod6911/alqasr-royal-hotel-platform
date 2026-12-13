"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Coins, Percent, UtensilsCrossed } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";

interface AnalyticsDto {
  range: string;
  currency: string;
  startDate: string;
  endDate: string;
  occupancy: {
    occupiedRooms: number;
    bookableRooms: number;
    totalRooms: number;
    occupancyRate: number;
  };
  revenue: {
    onlinePaid: number;
    receptionPaid: number;
    pendingUnpaid: number;
    totalCollected: number;
  };
  roomService: {
    totalRevenue: number;
    orderCount: number;
    completedCount: number;
  };
  dailyTrend: Array<{ date: string; revenue: number }>;
  topRoomTypes: Array<{
    roomTypeId: string;
    nameAr: string;
    nameEn: string;
    bookingsCount: number;
    revenue: number;
  }>;
}

export function OwnerAnalyticsDashboard({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const [range, setRange] = useState<"today" | "7d" | "30d" | "custom">("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<AnalyticsDto | null>(null);

  const loadAnalytics = useCallback(async () => {
    const params = new URLSearchParams({ range });
    if (range === "custom") {
      if (!from || !to || to < from) return;
      params.set("from", from);
      params.set("to", to);
    }

    const res = await fetch(`/api/owner/analytics?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const json = (await res.json()) as { ok?: boolean } & Partial<AnalyticsDto>;
    if (json.ok && json.occupancy && json.revenue && json.roomService) {
      setData(json as AnalyticsDto);
    }
  }, [range, from, to]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const currency = data?.currency ?? "SAR";
  const revTotal =
    (data?.revenue.onlinePaid ?? 0) +
    (data?.revenue.receptionPaid ?? 0) +
    (data?.revenue.pendingUnpaid ?? 0);

  const onlinePct =
    revTotal > 0 ? ((data?.revenue.onlinePaid ?? 0) / revTotal) * 100 : 0;
  const receptionPct =
    revTotal > 0 ? ((data?.revenue.receptionPaid ?? 0) / revTotal) * 100 : 0;
  const pendingPct =
    revTotal > 0 ? ((data?.revenue.pendingUnpaid ?? 0) / revTotal) * 100 : 0;

  const trend = data?.dailyTrend ?? [];
  const maxDaily = Math.max(1, ...trend.map((d) => d.revenue));

  return (
    <div className="space-y-6">
      {/* Date Range Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "today", label: t.ownerRangeToday },
              { key: "7d", label: t.ownerRange7d },
              { key: "30d", label: t.ownerRange30d },
              { key: "custom", label: t.ownerRangeCustom },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setRange(item.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                range === item.key
                  ? "bg-[#121212] text-[#FAF8F5]"
                  : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A] hover:text-[#121212]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {range === "custom" ? (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs tabular-nums"
            />
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs tabular-nums"
            />
          </div>
        ) : data ? (
          <p className="text-xs text-[#5A5A5A] tabular-nums">
            {data.startDate} → {data.endDate}
          </p>
        ) : null}
      </div>

      {/* Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-xs text-[#5A5A5A]">
            <span>{t.ownerKpiOccupancy}</span>
            <Percent className="h-4 w-4 text-[#C5A059]" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-[#121212] tabular-nums">
            {data?.occupancy.occupancyRate ?? 0}%
          </p>
          <p className="mt-1 text-xs text-[#5A5A5A] tabular-nums">
            {data?.occupancy.occupiedRooms ?? 0} /{" "}
            {data?.occupancy.bookableRooms ?? 0} rooms
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-xs text-[#5A5A5A]">
            <span>{t.ownerKpiTotalRevenue}</span>
            <Coins className="h-4 w-4 text-[#C5A059]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#121212] tabular-nums">
            {formatCurrency(data?.revenue.totalCollected ?? 0, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#5A5A5A] tabular-nums">
            Online: {formatCurrency(data?.revenue.onlinePaid ?? 0, currency, locale)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-xs text-[#5A5A5A]">
            <span>{t.ownerKpiRoomService}</span>
            <UtensilsCrossed className="h-4 w-4 text-[#C5A059]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#121212] tabular-nums">
            {formatCurrency(data?.roomService.totalRevenue ?? 0, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#5A5A5A] tabular-nums">
            {data?.roomService.orderCount ?? 0} orders (
            {data?.roomService.completedCount ?? 0} completed)
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5">
          <div className="flex items-center justify-between text-xs text-[#5A5A5A]">
            <span>{t.ownerKpiPendingUnpaid}</span>
            <Building2 className="h-4 w-4 text-[#C5A059]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#121212] tabular-nums">
            {formatCurrency(data?.revenue.pendingUnpaid ?? 0, currency, locale)}
          </p>
          <p className="mt-1 text-xs text-[#5A5A5A]">Pay at Reception</p>
        </div>
      </div>

      {/* Minimalist Quiet-Luxury SVG Visualizations */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Revenue Channel Split */}
        <section className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6 lg:col-span-5">
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.ownerRevenueSplitTitle}
          </h2>

          <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#FAF8F5]">
            <div
              style={{ width: `${onlinePct}%` }}
              className="bg-emerald-700 transition-all"
            />
            <div
              style={{ width: `${receptionPct}%` }}
              className="bg-[#121212] transition-all"
            />
            <div
              style={{ width: `${pendingPct}%` }}
              className="bg-[#C5A059] transition-all"
            />
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-[#5A5A5A]">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" />
                <span>PAID ONLINE</span>
              </dt>
              <dd className="font-semibold text-[#121212] tabular-nums">
                {formatCurrency(data?.revenue.onlinePaid ?? 0, currency, locale)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-[#5A5A5A]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#121212]" />
                <span>PAID AT RECEPTION</span>
              </dt>
              <dd className="font-semibold text-[#121212] tabular-nums">
                {formatCurrency(data?.revenue.receptionPaid ?? 0, currency, locale)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-[#5A5A5A]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#C5A059]" />
                <span>PENDING UNPAID</span>
              </dt>
              <dd className="font-semibold text-[#121212] tabular-nums">
                {formatCurrency(data?.revenue.pendingUnpaid ?? 0, currency, locale)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Daily Revenue Trend SVG Bar Chart */}
        <section className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6 lg:col-span-7">
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.ownerDailyTrendTitle}
          </h2>

          <svg
            viewBox="0 0 600 160"
            className="h-44 w-full"
            role="img"
            aria-label={t.ownerDailyTrendTitle}
          >
            <line
              x1="0"
              y1="140"
              x2="600"
              y2="140"
              stroke="#E8E3DC"
              strokeWidth="1"
            />
            {trend.map((point, idx) => {
              const barWidth = Math.max(4, Math.floor(560 / Math.max(1, trend.length)) - 3);
              const x = 10 + idx * (barWidth + 3);
              const barH = Math.max(3, Math.round((point.revenue / maxDaily) * 120));
              const y = 140 - barH;
              return (
                <g key={point.date}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barH}
                    rx={3}
                    fill={point.revenue > 0 ? "#C5A059" : "#E8E3DC"}
                  >
                    <title>
                      {point.date}: {point.revenue} {currency}
                    </title>
                  </rect>
                </g>
              );
            })}
          </svg>
        </section>
      </div>

      {/* Top-Performing Room Types */}
      <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
        <h2 className="font-editorial mb-4 text-lg font-semibold text-[#121212]">
          {t.ownerTopSuitesTitle}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-[#E8E3DC] text-[#5A5A5A]">
                <th className="py-2 text-start">{t.roomSpecsTitle}</th>
                <th className="py-2 text-start">Bookings</th>
                <th className="py-2 text-end">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3DC]">
              {(data?.topRoomTypes ?? []).map((rt) => (
                <tr key={rt.roomTypeId}>
                  <td className="py-3 font-medium text-[#121212]">
                    {locale === "ar" ? rt.nameAr : rt.nameEn}
                  </td>
                  <td className="py-3 tabular-nums text-[#5A5A5A]">
                    {rt.bookingsCount}
                  </td>
                  <td className="py-3 text-end font-semibold text-[#121212] tabular-nums">
                    {formatCurrency(rt.revenue, currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
