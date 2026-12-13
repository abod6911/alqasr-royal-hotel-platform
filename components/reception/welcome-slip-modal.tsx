"use client";

import React, { useState } from "react";
import { Check, Copy, KeyRound, Printer, X } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatDateLocalized, getDictionary } from "@/lib/i18n/dictionaries";

export interface WelcomeSlipData {
  roomNumber: string;
  guestFullName: string;
  bookingRef: string;
  checkOutDate: string;
  plainPin: string;
  signedCheckInUrl: string;
  qrCodeDataUrl: string;
  expiresAt: string;
}

export function WelcomeSlipModal({
  slip,
  locale,
  onClose,
}: {
  slip: WelcomeSlipData | null;
  locale: Locale;
  onClose: () => void;
}) {
  const t = getDictionary(locale);
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!slip) return null;

  async function copyPin() {
    if (!slip) return;
    await navigator.clipboard?.writeText(slip.plainPin).catch(() => null);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  }

  async function copyUrl() {
    if (!slip) return;
    await navigator.clipboard?.writeText(slip.signedCheckInUrl).catch(() => null);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121212]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6 shadow-2xl">
        <div className="no-print flex items-start justify-between gap-3 border-b border-[#E8E3DC] pb-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#C5A059]" />
            <div>
              <h2 className="font-editorial text-lg font-semibold text-[#121212]">
                {t.recWelcomeSlipTitle}
              </h2>
              <p className="text-xs text-[#5A5A5A]">
                {t.recWelcomeSlipSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full border border-[#E8E3DC] p-1.5 text-[#5A5A5A] hover:text-[#121212]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-center">
          <div className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4">
            <p className="text-xs text-[#5A5A5A]">
              {t.recRoomBadge} #{slip.roomNumber}
            </p>
            <p className="mt-0.5 text-base font-semibold text-[#121212]">
              {slip.guestFullName}
            </p>
            <p className="mt-1 text-xs text-[#5A5A5A] tabular-nums">
              {slip.bookingRef} · {t.searchCheckOut}:{" "}
              {formatDateLocalized(slip.checkOutDate, locale)}
            </p>
          </div>

          <div className="rounded-xl border border-[#C5A059]/60 bg-[#FFFFFF] p-4">
            <p className="text-xs font-medium text-[#5A5A5A]">
              {t.recPinCodeLabel}
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-[0.25em] text-[#121212]">
              {slip.plainPin}
            </p>
          </div>

          <div className="flex justify-center">
            <img
              src={slip.qrCodeDataUrl}
              alt={`Room ${slip.roomNumber} Check-In QR`}
              className="h-44 w-44 rounded-xl border border-[#E8E3DC] p-2"
            />
          </div>

          <div className="no-print grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={() => void copyPin()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#121212] hover:border-[#121212]"
            >
              {copiedPin ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#C5A059]" />
              )}
              <span>{t.recCopyPin}</span>
            </button>

            <button
              type="button"
              onClick={() => void copyUrl()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#121212] hover:border-[#121212]"
            >
              {copiedUrl ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#C5A059]" />
              )}
              <span>{t.recCopyQrUrl}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#121212] px-5 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A]"
          >
            <Printer className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>{t.recPrintSlip}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
