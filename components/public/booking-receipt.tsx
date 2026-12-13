"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Printer,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import {
  formatCurrency,
  formatDateLocalized,
  getDictionary,
} from "@/lib/i18n/dictionaries";

export interface ReceiptBookingView {
  bookingRef: string;
  bookingStatus: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED";
  paymentStatus: "UNPAID" | "PAID_ONLINE" | "PAID_AT_RECEPTION" | "REFUNDED";
  paymentMethod: string | null;
  paymentReference: string | null;
  roomTypeNameAr: string;
  roomTypeNameEn: string;
  guestFullName: string;
  guestPhone: string;
  guestEmail: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  specialRequests: string | null;
  totalAmount: string;
  currency: string;
}

export function BookingReceipt({
  locale,
  booking,
  confirmationToken,
  canSimulateOnlinePay,
}: {
  locale: Locale;
  booking: ReceiptBookingView;
  confirmationToken: string;
  canSimulateOnlinePay: boolean;
}) {
  const router = useRouter();
  const t = getDictionary(locale);
  const [copied, setCopied] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const paymentBadge = {
    PAID_ONLINE: {
      label: t.badgePaidOnline,
      cls: "border-emerald-200 bg-emerald-50 text-emerald-900",
    },
    PAID_AT_RECEPTION: {
      label: t.badgePaidReception,
      cls: "border-emerald-200 bg-emerald-50 text-emerald-900",
    },
    UNPAID: {
      label: t.badgeUnpaidReception,
      cls: "border-[#C5A059]/50 bg-[#FAF8F5] text-[#121212]",
    },
    REFUNDED: {
      label: t.badgeRefunded,
      cls: "border-slate-200 bg-slate-100 text-slate-800",
    },
  }[booking.paymentStatus];

  const bookingStatusLabel = {
    PENDING: t.badgePending,
    CONFIRMED: t.badgeConfirmed,
    CHECKED_IN: t.badgeCheckedIn,
    CHECKED_OUT: t.badgeCheckedOut,
    CANCELLED: t.badgeCancelled,
  }[booking.bookingStatus];

  async function handleCopy() {
    await navigator.clipboard?.writeText(booking.bookingRef).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSandboxPay() {
    setSimulating(true);
    setSimError(null);
    try {
      const res = await fetch("/api/payments/sandbox/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingRef: booking.bookingRef,
          confirmationToken,
          paymentMethod: "ONLINE_CARD",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setSimError(data.error?.message ?? "Sandbox payment failed");
        setSimulating(false);
        return;
      }
      router.refresh();
    } catch {
      setSimError("Network error while simulating payment webhook");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-7 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E3DC] pb-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#C5A059]">
              {t.hotelName}
            </p>
            <h1 className="font-editorial text-2xl font-semibold text-[#121212] sm:text-3xl">
              {t.receiptTitle}
            </h1>
            <p className="text-sm text-[#5A5A5A]">{t.receiptSubtitle}</p>
          </div>

          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] px-4 py-2 text-xs font-medium text-[#121212] hover:border-[#121212]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#C5A059]" />
              )}
              <span>{copied ? t.copiedRefBtn : t.copyRefBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#121212] px-4 py-2 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A]"
            >
              <Printer className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{t.printReceiptBtn}</span>
            </button>
          </div>
        </div>

        {/* Reference + Status Badges */}
        <div className="mt-6 grid gap-4 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-[#5A5A5A]">{t.bookingRefLabel}</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#121212]">
              {booking.bookingRef}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#5A5A5A]">{t.bookingStatusLabel}</p>
            <span className="mt-1.5 inline-flex items-center rounded-full border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#121212]">
              {bookingStatusLabel}
            </span>
          </div>

          <div>
            <p className="text-xs text-[#5A5A5A]">{t.paymentStatusLabel}</p>
            <span
              className={`mt-1.5 inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${paymentBadge.cls}`}
            >
              {paymentBadge.label}
            </span>
          </div>
        </div>

        {/* Stay & Guest Details */}
        <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#5A5A5A]">{t.roomSpecsTitle}</dt>
            <dd className="mt-1 font-medium text-[#121212]">
              {locale === "ar" ? booking.roomTypeNameAr : booking.roomTypeNameEn}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#5A5A5A]">{t.guestFullNameLabel}</dt>
            <dd className="mt-1 font-medium text-[#121212]">
              {booking.guestFullName}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#5A5A5A]">{t.searchCheckIn}</dt>
            <dd className="mt-1 font-medium text-[#121212] tabular-nums">
              {formatDateLocalized(booking.checkInDate, locale)}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#5A5A5A]">{t.searchCheckOut}</dt>
            <dd className="mt-1 font-medium text-[#121212] tabular-nums">
              {formatDateLocalized(booking.checkOutDate, locale)}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#5A5A5A]">{t.guestPhoneLabel}</dt>
            <dd dir="ltr" className="mt-1 text-start text-[#121212] tabular-nums">
              {booking.guestPhone}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#5A5A5A]">{t.guestEmailLabel}</dt>
            <dd dir="ltr" className="mt-1 text-start text-[#121212]">
              {booking.guestEmail}
            </dd>
          </div>
        </dl>

        {booking.specialRequests ? (
          <div className="mt-5 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 text-xs text-[#5A5A5A]">
            <p className="font-medium text-[#121212]">{t.specialRequestsLabel}</p>
            <p className="mt-1">{booking.specialRequests}</p>
          </div>
        ) : null}

        <div className="mt-6 flex items-center justify-between border-t border-[#E8E3DC] pt-5">
          <span className="text-sm font-medium text-[#5A5A5A]">
            {t.totalAmountLabel}
          </span>
          <span className="text-2xl font-semibold text-[#121212] tabular-nums">
            {formatCurrency(booking.totalAmount, booking.currency, locale)}
          </span>
        </div>
      </div>

      {/* Dev-Only Sandbox Webhook Trigger for Unpaid Bookings */}
      {canSimulateOnlinePay ? (
        <div className="no-print space-y-3 rounded-2xl border border-[#C5A059]/60 bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
            <Sparkles className="h-4 w-4 text-[#C5A059]" />
            <span>{t.sandboxPaymentTitle}</span>
          </div>
          <p className="text-xs text-[#5A5A5A]">{t.sandboxPaymentBody}</p>
          {simError ? (
            <p className="text-xs text-rose-700">{simError}</p>
          ) : null}
          <button
            type="button"
            disabled={simulating}
            onClick={() => void handleSandboxPay()}
            className="inline-flex items-center gap-2 rounded-full bg-[#121212] px-6 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A] disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4 text-[#C5A059]" />
            <span>
              {simulating ? t.sandboxProcessingBtn : t.sandboxConfirmBtn}
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
