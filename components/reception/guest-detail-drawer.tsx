"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  CreditCard,
  DoorOpen,
  LogOut,
  Phone,
  Sparkles,
  X,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import {
  formatCurrency,
  formatDateLocalized,
  getDictionary,
} from "@/lib/i18n/dictionaries";
import { OperationalStatusBadge } from "./status-badges";
import type { WelcomeSlipData } from "./welcome-slip-modal";

export interface ReceptionBookingRow {
  id: string;
  bookingRef: string;
  roomTypeId: string;
  roomType: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
  };
  assignedRoom: {
    id: string;
    roomNumber: string;
    floor: number;
    status: string;
    notes: string | null;
  } | null;
  guestFullName: string;
  guestPhone: string;
  guestEmail: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  specialRequests: string | null;
  totalAmount: string;
  bookingStatus: string;
  paymentStatus: string;
  paymentMethod: string | null;
  paymentReference: string | null;
  paidAt: string | null;
  processedBy: string | null;
  hasActiveStaySession: boolean;
  createdAt: string;
}

export interface AvailablePhysicalRoom {
  id: string;
  roomNumber: string;
  floor: number;
  notes: string | null;
}

export function GuestDetailDrawer({
  booking,
  availableRooms,
  currency,
  locale,
  onClose,
  onMutated,
  onCheckInSuccess,
}: {
  booking: ReceptionBookingRow | null;
  availableRooms: AvailablePhysicalRoom[];
  currency: string;
  locale: Locale;
  onClose: () => void;
  onMutated: () => Promise<void>;
  onCheckInSuccess: (slip: WelcomeSlipData) => void;
}) {
  const t = getDictionary(locale);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "POS_CARD">("POS_CARD");
  const [paymentRef, setPaymentRef] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setPaymentRef("");
    setSelectedRoomId(availableRooms[0]?.id ?? "");
  }, [booking?.id, availableRooms]);

  if (!booking) return null;

  const canPay =
    booking.paymentStatus === "UNPAID" && booking.bookingStatus !== "CANCELLED";
  const canCheckIn =
    booking.bookingStatus === "PENDING" || booking.bookingStatus === "CONFIRMED";
  const canCheckOut = booking.bookingStatus === "CHECKED_IN";

  async function copyPhone() {
    if (!booking) return;
    await navigator.clipboard?.writeText(booking.guestPhone).catch(() => null);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  }

  async function handleCollectPayment() {
    if (!booking) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/reception/bookings/${encodeURIComponent(booking.id)}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentMethod,
            paymentReference: paymentRef.trim() || undefined,
          }),
        }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to collect payment");
        return;
      }
      await onMutated();
    } catch {
      setError("Network error while recording payment");
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkRoomClean(roomId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reception/rooms/${encodeURIComponent(roomId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearCleaningNote: true }),
      });
      if (!res.ok) {
        setError("Failed to mark room clean");
        return;
      }
      await onMutated();
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckIn() {
    if (!booking || !selectedRoomId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/reception/bookings/${encodeURIComponent(booking.id)}/check-in`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roomId: selectedRoomId }),
        }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        welcomeSlip?: WelcomeSlipData;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.welcomeSlip) {
        setError(data.error?.message ?? "Failed to check in guest");
        return;
      }
      await onMutated();
      onCheckInSuccess(data.welcomeSlip);
    } catch {
      setError("Network error during check-in");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOut() {
    if (!booking) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/reception/bookings/${encodeURIComponent(booking.id)}/check-out`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to check out guest");
        return;
      }
      await onMutated();
    } catch {
      setError("Network error during check-out");
    } finally {
      setBusy(false);
    }
  }

  const selectedRoomObj = availableRooms.find((r) => r.id === selectedRoomId);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#121212]/45 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-s border-[#E8E3DC] bg-[#FFFFFF] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E8E3DC] pb-4">
          <div className="space-y-1">
            <p className="font-mono text-xs font-semibold text-[#C5A059]">
              {booking.bookingRef}
            </p>
            <h2 className="font-editorial text-xl font-semibold text-[#121212]">
              {booking.guestFullName}
            </h2>
            <OperationalStatusBadge
              bookingStatus={booking.bookingStatus}
              paymentStatus={booking.paymentStatus}
              locale={locale}
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-full border border-[#E8E3DC] p-2 text-[#5A5A5A] hover:text-[#121212]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        ) : null}

        {/* Guest & Stay Info */}
        <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 text-xs">
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <dt className="text-[#5A5A5A]">{t.guestPhoneLabel}</dt>
              <dd dir="ltr" className="mt-0.5 font-medium text-[#121212] tabular-nums">
                {booking.guestPhone}
              </dd>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void copyPhone()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E8E3DC] bg-[#FFFFFF] px-2.5 py-1.5 text-[11px] font-medium text-[#121212]"
              >
                {copiedPhone ? (
                  <Check className="h-3 w-3 text-emerald-700" />
                ) : (
                  <Copy className="h-3 w-3 text-[#C5A059]" />
                )}
                <span>{t.copyRefBtn}</span>
              </button>
              <a
                href={`tel:${booking.guestPhone}`}
                className="inline-flex items-center gap-1 rounded-lg bg-[#121212] px-2.5 py-1.5 text-[11px] font-medium text-[#FAF8F5]"
              >
                <Phone className="h-3 w-3 text-[#C5A059]" />
                <span>Call</span>
              </a>
            </div>
          </div>

          <div>
            <dt className="text-[#5A5A5A]">{t.guestEmailLabel}</dt>
            <dd dir="ltr" className="mt-0.5 truncate text-[#121212]">
              {booking.guestEmail}
            </dd>
          </div>

          <div>
            <dt className="text-[#5A5A5A]">{t.roomSpecsTitle}</dt>
            <dd className="mt-0.5 font-medium text-[#121212]">
              {locale === "ar"
                ? booking.roomType.nameAr
                : booking.roomType.nameEn}
            </dd>
          </div>

          <div>
            <dt className="text-[#5A5A5A]">{t.searchCheckIn}</dt>
            <dd className="mt-0.5 font-medium text-[#121212] tabular-nums">
              {formatDateLocalized(booking.checkInDate, locale)}
            </dd>
          </div>

          <div>
            <dt className="text-[#5A5A5A]">{t.searchCheckOut}</dt>
            <dd className="mt-0.5 font-medium text-[#121212] tabular-nums">
              {formatDateLocalized(booking.checkOutDate, locale)}
            </dd>
          </div>

          <div>
            <dt className="text-[#5A5A5A]">{t.totalAmountLabel}</dt>
            <dd className="mt-0.5 text-sm font-semibold text-[#121212] tabular-nums">
              {formatCurrency(booking.totalAmount, currency, locale)}
            </dd>
          </div>

          <div>
            <dt className="text-[#5A5A5A]">{t.recRoomBadge}</dt>
            <dd className="mt-0.5 font-semibold text-[#121212]">
              {booking.assignedRoom ? `#${booking.assignedRoom.roomNumber}` : "—"}
            </dd>
          </div>

          {booking.specialRequests ? (
            <div className="col-span-2 border-t border-[#E8E3DC] pt-3">
              <dt className="text-[#5A5A5A]">{t.specialRequestsLabel}</dt>
              <dd className="mt-0.5 text-[#121212]">{booking.specialRequests}</dd>
            </div>
          ) : null}

          {booking.paidAt ? (
            <div className="col-span-2 border-t border-[#E8E3DC] pt-3 text-[11px] text-[#5A5A5A]">
              Paid ({booking.paymentMethod ?? "—"})
              {booking.paymentReference ? ` · Ref: ${booking.paymentReference}` : ""}
              {booking.processedBy ? ` · By: ${booking.processedBy}` : ""}
            </div>
          ) : null}
        </dl>

        {/* Action 1: Collect Reception Payment */}
        {canPay ? (
          <section className="mt-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
              <CreditCard className="h-4 w-4 text-amber-700" />
              <span>{t.recCollectPaymentTitle}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("CASH")}
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  paymentMethod === "CASH"
                    ? "border-[#121212] bg-[#121212] text-[#FAF8F5]"
                    : "border-[#E8E3DC] bg-[#FFFFFF] text-[#121212]"
                }`}
              >
                {t.recMethodCash}
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("POS_CARD")}
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  paymentMethod === "POS_CARD"
                    ? "border-[#121212] bg-[#121212] text-[#FAF8F5]"
                    : "border-[#E8E3DC] bg-[#FFFFFF] text-[#121212]"
                }`}
              >
                {t.recMethodPos}
              </button>
            </div>

            <input
              type="text"
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              placeholder={t.recReceiptRefPlaceholder}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs text-[#121212] focus:border-[#C5A059] focus:outline-none"
            />

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCollectPayment()}
              className="w-full rounded-full bg-[#121212] px-4 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A] disabled:opacity-50"
            >
              {t.recConfirmPaidBtn}
            </button>
          </section>
        ) : null}

        {/* Action 2: Check-In Guest */}
        {canCheckIn ? (
          <section className="mt-5 space-y-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#121212]">
              <DoorOpen className="h-4 w-4 text-[#C5A059]" />
              <span>{t.recCheckInTitle}</span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] text-[#5A5A5A]">
                {t.recSelectRoomLabel}
              </label>
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs text-[#121212] focus:border-[#C5A059] focus:outline-none"
              >
                {availableRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.roomNumber} (Floor {r.floor})
                    {r.notes === "NEEDS_CLEANING"
                      ? ` — ${t.recNeedsCleaningTag}`
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            {selectedRoomObj?.notes === "NEEDS_CLEANING" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMarkRoomClean(selectedRoomObj.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-900"
              >
                <Sparkles className="h-3 w-3" />
                <span>{t.recMarkCleanBtn}</span>
              </button>
            ) : null}

            <button
              type="button"
              disabled={busy || !selectedRoomId}
              onClick={() => void handleCheckIn()}
              className="w-full rounded-full bg-[#121212] px-4 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A] disabled:opacity-50"
            >
              {t.recCheckInBtn}
            </button>
          </section>
        ) : null}

        {/* Action 3: Check-Out Guest */}
        {canCheckOut ? (
          <section className="mt-5 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
            <p className="text-xs leading-relaxed text-indigo-950">
              {t.recCheckOutWarning}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCheckOut()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-indigo-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.recCheckOutBtn}</span>
            </button>
          </section>
        ) : null}
      </div>
    </div>
  );
}
