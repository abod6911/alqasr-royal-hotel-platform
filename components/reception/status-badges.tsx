import React from "react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export type OperationalBadgeKey =
  | "BOOKED_UNPAID"
  | "PAID_ONLINE_CONFIRMED"
  | "PAID_AT_RECEPTION"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "CANCELLED";

export function getOperationalBadgeKey(
  bookingStatus: string,
  paymentStatus: string
): OperationalBadgeKey {
  if (bookingStatus === "CANCELLED") return "CANCELLED";
  if (bookingStatus === "CHECKED_OUT") return "CHECKED_OUT";
  if (bookingStatus === "CHECKED_IN") return "CHECKED_IN";
  if (paymentStatus === "PAID_ONLINE") return "PAID_ONLINE_CONFIRMED";
  if (paymentStatus === "PAID_AT_RECEPTION") return "PAID_AT_RECEPTION";
  return "BOOKED_UNPAID";
}

const BADGE_STYLES: Record<OperationalBadgeKey, string> = {
  BOOKED_UNPAID: "border-amber-300 bg-amber-50 text-amber-900",
  PAID_ONLINE_CONFIRMED: "border-emerald-300 bg-emerald-50 text-emerald-900",
  PAID_AT_RECEPTION: "border-teal-300 bg-teal-50 text-teal-900",
  CHECKED_IN: "border-indigo-300 bg-indigo-50 text-indigo-900",
  CHECKED_OUT: "border-slate-300 bg-slate-100 text-slate-700",
  CANCELLED: "border-rose-300 bg-rose-50 text-rose-900",
};

export function OperationalStatusBadge({
  bookingStatus,
  paymentStatus,
  locale,
}: {
  bookingStatus: string;
  paymentStatus: string;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const key = getOperationalBadgeKey(bookingStatus, paymentStatus);

  const label = {
    BOOKED_UNPAID: t.recBadgeBookedUnpaid,
    PAID_ONLINE_CONFIRMED: t.recBadgePaidOnline,
    PAID_AT_RECEPTION: t.recBadgePaidReception,
    CHECKED_IN: t.recBadgeCheckedIn,
    CHECKED_OUT: t.recBadgeCheckedOut,
    CANCELLED: t.recBadgeCancelled,
  }[key];

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight ${BADGE_STYLES[key]}`}
    >
      {label}
    </span>
  );
}
