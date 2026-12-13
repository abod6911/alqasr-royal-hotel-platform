"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldAlert } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function BookingVerifyGate({
  locale,
  initialBookingRef = "",
  lockRef = false,
}: {
  locale: Locale;
  initialBookingRef?: string;
  lockRef?: boolean;
}) {
  const router = useRouter();
  const t = getDictionary(locale);

  const [bookingRef, setBookingRef] = useState(initialBookingRef);
  const [verification, setVerification] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedRef = bookingRef.trim().toUpperCase();
    if (!cleanedRef || !verification.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(cleanedRef)}/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ verification: verification.trim() }),
        }
      );

      const data = (await res.json()) as {
        ok?: boolean;
        confirmationToken?: string;
        error?: { message?: string };
      };

      if (!res.ok || !data.ok || !data.confirmationToken) {
        setError(data.error?.message ?? "Verification failed");
        setLoading(false);
        return;
      }

      router.push(
        `/booking/${encodeURIComponent(cleanedRef)}?token=${encodeURIComponent(
          data.confirmationToken
        )}`
      );
      router.refresh();
    } catch {
      setError("Network error while verifying booking");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-md space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-7 shadow-sm"
    >
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-[#121212]">
          <LockKeyhole className="h-5 w-5 text-[#C5A059]" />
          <h1 className="font-editorial text-2xl font-semibold">
            {lockRef ? t.verifyGateTitle : t.findBookingTitle}
          </h1>
        </div>
        <p className="text-sm text-[#5A5A5A]">
          {lockRef ? t.verifyGateSubtitle : t.findBookingSubtitle}
        </p>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {!lockRef ? (
        <div className="space-y-1.5">
          <label
            htmlFor="bookingRef"
            className="block text-xs font-medium text-[#5A5A5A]"
          >
            {t.bookingRefInputLabel}
          </label>
          <input
            id="bookingRef"
            type="text"
            dir="ltr"
            required
            value={bookingRef}
            onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
            placeholder="QSR-2026-1001"
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 font-mono text-sm text-[#121212] uppercase focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-4 py-3 text-xs text-[#5A5A5A]">
          {t.bookingRefLabel}:{" "}
          <code className="font-semibold text-[#121212]">{bookingRef}</code>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="verification"
          className="block text-xs font-medium text-[#5A5A5A]"
        >
          {t.verifyInputLabel}
        </label>
        <input
          id="verification"
          type="text"
          required
          value={verification}
          onChange={(e) => setVerification(e.target.value)}
          placeholder={t.verifyInputPlaceholder}
          className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-[#121212] px-6 py-3 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A] disabled:opacity-50"
      >
        {t.verifySubmitBtn}
      </button>
    </form>
  );
}
