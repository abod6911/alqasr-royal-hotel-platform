"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Clock, UtensilsCrossed, Volume2, VolumeX, Wrench } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";

interface DispatchOrder {
  id: string;
  orderNumber: string;
  roomNumber: string;
  floor: number;
  guestFullName: string;
  bookingRef: string;
  status: "PENDING" | "PREPARING" | "DELIVERING" | "COMPLETED" | "CANCELLED";
  notes: string | null;
  totalAmount: string;
  createdAt: string;
  items: Array<{
    id: string;
    itemNameAr: string;
    itemNameEn: string;
    quantity: number;
    lineTotal: string;
  }>;
}

interface DispatchHousekeeping {
  id: string;
  roomNumber: string;
  floor: number;
  guestFullName: string;
  requestType: "CLEANING" | "TOWELS" | "AMENITIES" | "MAINTENANCE";
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  notes: string | null;
  createdAt: string;
}

function playSubtleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Browser autoplay policy may block audio before interaction
  }
}

function formatElapsed(iso: string): string {
  const diffMin = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  );
  if (diffMin < 60) return `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  return `${hrs}h ${diffMin % 60}m`;
}

export function RequestsQueue({
  locale,
  currency,
}: {
  locale: Locale;
  currency: string;
}) {
  const t = getDictionary(locale);
  const [orders, setOrders] = useState<DispatchOrder[]>([]);
  const [hkRequests, setHkRequests] = useState<DispatchHousekeeping[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newAlertPulse, setNewAlertPulse] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const fetchQueue = useCallback(async () => {
    const res = await fetch("/api/reception/requests", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      ok?: boolean;
      orders?: DispatchOrder[];
      housekeepingRequests?: DispatchHousekeeping[];
    };
    if (data.ok) {
      setOrders(data.orders ?? []);
      setHkRequests(data.housekeepingRequests ?? []);
    }
  }, []);

  useEffect(() => {
    void fetchQueue();
  }, [fetchQueue]);

  useEffect(() => {
    const es = new EventSource("/api/reception/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as { type?: string };
        if (
          parsed.type === "NEW_ORDER" ||
          parsed.type === "NEW_HOUSEKEEPING"
        ) {
          setNewAlertPulse(true);
          setTimeout(() => setNewAlertPulse(false), 4000);
          if (soundRef.current) playSubtleChime();
        }
      } catch {
        // Ignore malformed SSE frame
      }
      void fetchQueue();
    };

    const poll = setInterval(() => void fetchQueue(), 7000);
    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [fetchQueue]);

  async function transitionOrder(
    orderId: string,
    status: DispatchOrder["status"]
  ) {
    setUpdatingId(orderId);
    try {
      await fetch(`/api/reception/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await fetchQueue();
    } finally {
      setUpdatingId(null);
    }
  }

  async function transitionHousekeeping(
    requestId: string,
    status: DispatchHousekeeping["status"]
  ) {
    setUpdatingId(requestId);
    try {
      await fetch(
        `/api/reception/housekeeping/${encodeURIComponent(requestId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      await fetchQueue();
    } finally {
      setUpdatingId(null);
    }
  }

  const hkTypeLabels: Record<DispatchHousekeeping["requestType"], string> = {
    CLEANING: t.roomHkCleaning,
    TOWELS: t.roomHkTowels,
    AMENITIES: t.roomHkAmenities,
    MAINTENANCE: t.roomHkMaintenance,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-editorial text-xl font-semibold text-[#121212]">
              {t.recQueueTitle}
            </h2>
            {newAlertPulse ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 animate-pulse">
                <Bell className="h-3 w-3" />
                NEW
              </span>
            ) : null}
          </div>
          <p className="text-xs text-[#5A5A5A]">{t.recQueueSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className="inline-flex items-center gap-2 rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-4 py-2 text-xs font-medium text-[#121212]"
        >
          {soundEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-[#C5A059]" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[#5A5A5A]" />
          )}
          <span>{soundEnabled ? t.recMuteAlerts : t.recEnableAlerts}</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Column 1: Room Service Orders */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
            <UtensilsCrossed className="h-4 w-4 text-[#C5A059]" />
            <span>
              {t.recOrdersTab} ({orders.length})
            </span>
          </div>

          {orders.map((order) => (
            <div
              key={order.id}
              className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[#121212] px-2.5 py-1 font-mono text-xs font-bold text-[#FAF8F5]">
                      {t.recRoomBadge} #{order.roomNumber}
                    </span>
                    <span className="font-mono text-xs text-[#5A5A5A]">
                      {order.orderNumber}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-[#121212]">
                    {order.guestFullName}
                  </p>
                </div>

                <div className="text-end">
                  <span className="inline-flex rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#121212]">
                    {t.orderStatusLabels[order.status] ?? order.status}
                  </span>
                  <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#5A5A5A] tabular-nums">
                    <Clock className="h-3 w-3" />
                    {formatElapsed(order.createdAt)}
                  </p>
                </div>
              </div>

              <ul className="space-y-1 border-y border-[#E8E3DC] py-2.5 text-xs">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>
                      <strong className="tabular-nums">{item.quantity}×</strong>{" "}
                      {locale === "ar" ? item.itemNameAr : item.itemNameEn}
                    </span>
                    <span className="tabular-nums text-[#5A5A5A]">
                      {formatCurrency(item.lineTotal, currency, locale)}
                    </span>
                  </li>
                ))}
              </ul>

              {order.notes ? (
                <p className="rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs text-[#5A5A5A]">
                  {order.notes}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-semibold text-[#121212] tabular-nums">
                  {formatCurrency(order.totalAmount, currency, locale)}
                </span>

                {order.status !== "COMPLETED" && order.status !== "CANCELLED" ? (
                  <div className="flex flex-wrap gap-1.5">
                    {order.status === "PENDING" ? (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => void transitionOrder(order.id, "PREPARING")}
                        className="rounded-full bg-[#121212] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F5]"
                      >
                        {t.orderStatusLabels.PREPARING}
                      </button>
                    ) : null}
                    {order.status === "PREPARING" ? (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => void transitionOrder(order.id, "DELIVERING")}
                        className="rounded-full bg-[#121212] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F5]"
                      >
                        {t.orderStatusLabels.DELIVERING}
                      </button>
                    ) : null}
                    {(order.status === "DELIVERING" ||
                      order.status === "PREPARING") ? (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => void transitionOrder(order.id, "COMPLETED")}
                        className="rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white"
                      >
                        {t.orderStatusLabels.COMPLETED}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          ))}

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-8 text-center text-xs text-[#5A5A5A]">
              {t.recNoRequests}
            </div>
          ) : null}
        </section>

        {/* Column 2: Housekeeping Requests */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
            <Wrench className="h-4 w-4 text-[#C5A059]" />
            <span>
              {t.recHousekeepingTab} ({hkRequests.length})
            </span>
          </div>

          {hkRequests.map((req) => (
            <div
              key={req.id}
              className="space-y-3 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[#121212] px-2.5 py-1 font-mono text-xs font-bold text-[#FAF8F5]">
                      {t.recRoomBadge} #{req.roomNumber}
                    </span>
                    <span className="text-xs font-semibold text-[#C5A059]">
                      {hkTypeLabels[req.requestType]}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-[#121212]">
                    {req.guestFullName}
                  </p>
                </div>

                <div className="text-end">
                  <span className="inline-flex rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#121212]">
                    {t.hkStatusLabels[req.status] ?? req.status}
                  </span>
                  <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#5A5A5A] tabular-nums">
                    <Clock className="h-3 w-3" />
                    {formatElapsed(req.createdAt)}
                  </p>
                </div>
              </div>

              {req.notes ? (
                <p className="rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs text-[#5A5A5A]">
                  {req.notes}
                </p>
              ) : null}

              {req.status !== "COMPLETED" && req.status !== "CANCELLED" ? (
                <div className="flex flex-wrap justify-end gap-1.5">
                  {req.status === "PENDING" ? (
                    <button
                      type="button"
                      disabled={updatingId === req.id}
                      onClick={() =>
                        void transitionHousekeeping(req.id, "IN_PROGRESS")
                      }
                      className="rounded-full bg-[#121212] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F5]"
                    >
                      {t.hkStatusLabels.IN_PROGRESS}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={updatingId === req.id}
                    onClick={() => void transitionHousekeeping(req.id, "COMPLETED")}
                    className="rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white"
                  >
                    {t.hkStatusLabels.COMPLETED}
                  </button>
                </div>
              ) : null}
            </div>
          ))}

          {hkRequests.length === 0 ? (
            <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-8 text-center text-xs text-[#5A5A5A]">
              {t.recNoRequests}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
