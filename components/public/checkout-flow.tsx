"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Hotel,
  Lock,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { z } from "zod";
import type { Locale } from "@/lib/i18n/config";
import {
  formatCurrency,
  formatDateLocalized,
  getDictionary,
} from "@/lib/i18n/dictionaries";
import type { PublicRoomTypeItem } from "@/lib/public/catalog";
import type { StayPriceBreakdown } from "@/services/pricing.service";

const COUNTRY_CODES = [
  { code: "+966", labelAr: "السعودية (+966)", labelEn: "Saudi Arabia (+966)" },
  { code: "+971", labelAr: "الإمارات (+971)", labelEn: "UAE (+971)" },
  { code: "+965", labelAr: "الكويت (+965)", labelEn: "Kuwait (+965)" },
  { code: "+973", labelAr: "البحرين (+973)", labelEn: "Bahrain (+973)" },
  { code: "+974", labelAr: "قطر (+974)", labelEn: "Qatar (+974)" },
  { code: "+968", labelAr: "عُمان (+968)", labelEn: "Oman (+968)" },
  { code: "+20", labelAr: "مصر (+20)", labelEn: "Egypt (+20)" },
  { code: "+962", labelAr: "الأردن (+962)", labelEn: "Jordan (+962)" },
  { code: "+44", labelAr: "المملكة المتحدة (+44)", labelEn: "UK (+44)" },
  { code: "+1", labelAr: "الولايات المتحدة (+1)", labelEn: "USA (+1)" },
];

export function CheckoutFlow({
  locale,
  room,
  checkInDate,
  checkOutDate,
  adults,
  childrenCount,
  initialBreakdown,
  enableOnlinePayments,
  enablePromoCodes,
  isDevSandbox,
}: {
  locale: Locale;
  room: PublicRoomTypeItem;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  childrenCount: number;
  initialBreakdown: StayPriceBreakdown;
  enableOnlinePayments: boolean;
  enablePromoCodes: boolean;
  isDevSandbox: boolean;
}) {
  const router = useRouter();
  const t = getDictionary(locale);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [breakdown, setBreakdown] = useState<StayPriceBreakdown>(initialBreakdown);

  // Promo state
  const [promoInput, setPromoInput] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Guest info state
  const [guestFullName, setGuestFullName] = useState("");
  const [countryCode, setCountryCode] = useState("+966");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Payment choice state
  const [paymentMode, setPaymentMode] = useState<"ONLINE" | "RECEPTION">(
    enableOnlinePayments ? "ONLINE" : "RECEPTION"
  );
  const [onlineMethod, setOnlineMethod] = useState<
    "MADA" | "ONLINE_CARD" | "APPLE_PAY"
  >("MADA");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Sandbox confirmation state after creating pending online booking
  const [pendingSandbox, setPendingSandbox] = useState<{
    bookingRef: string;
    confirmationToken: string;
    intentId: string;
    method: "MADA" | "ONLINE_CARD" | "APPLE_PAY";
  } | null>(null);
  const [sandboxCompleting, setSandboxCompleting] = useState(false);

  const roomName = locale === "ar" ? room.nameAr : room.nameEn;

  async function applyPromoCode(codeToApply: string | null) {
    setPromoLoading(true);
    setPromoFeedback(null);
    try {
      const res = await fetch("/api/pricing/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomTypeId: room.id,
          checkInDate,
          checkOutDate,
          promoCode: codeToApply ?? undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        breakdown?: StayPriceBreakdown;
        error?: { message?: string };
      };

      if (!res.ok || !data.ok || !data.breakdown) {
        setPromoFeedback({
          type: "error",
          text: data.error?.message ?? t.promoInvalid,
        });
        return;
      }

      setBreakdown(data.breakdown);
      if (codeToApply) {
        setPromoFeedback({ type: "success", text: t.promoApplied });
      }
    } catch {
      setPromoFeedback({ type: "error", text: t.promoInvalid });
    } finally {
      setPromoLoading(false);
    }
  }

  function validateGuestStep(): boolean {
    const schema = z.object({
      guestFullName: z.string().trim().min(2, t.errNameShort).max(120),
      phoneLocal: z
        .string()
        .trim()
        .refine((v) => /^\d{6,13}$/.test(v.replace(/[\s\-()]/g, "").replace(/^0+/, "")), {
          message: t.errPhoneInvalid,
        }),
      guestEmail: z.string().trim().email(t.errEmailInvalid),
    });

    const parsed = schema.safeParse({
      guestFullName,
      phoneLocal,
      guestEmail,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return false;
    }

    setFieldErrors({});
    return true;
  }

  function buildFullInternationalPhone(): string {
    const cleanedLocal = phoneLocal.replace(/[\s\-()]/g, "").replace(/^0+/, "");
    return `${countryCode}${cleanedLocal}`;
  }

  async function handleConfirmBooking() {
    if (!validateGuestStep()) {
      setStep(2);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);

    const payOnline = enableOnlinePayments && paymentMode === "ONLINE";

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomTypeId: room.id,
          guestFullName: guestFullName.trim(),
          guestPhone: buildFullInternationalPhone(),
          guestEmail: guestEmail.trim(),
          checkInDate,
          checkOutDate,
          adults,
          children: childrenCount,
          arrivalTime: arrivalTime.trim() || undefined,
          specialRequests: specialRequests.trim() || undefined,
          promoCode: breakdown.promoCode ?? undefined,
          payOnline,
          paymentMethod: payOnline ? onlineMethod : "CASH",
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        booking?: { bookingRef: string };
        confirmationToken?: string;
        paymentIntent?: { intentId: string } | null;
        error?: { message?: string };
      };

      if (!res.ok || !data.ok || !data.booking || !data.confirmationToken) {
        setSubmitError(data.error?.message ?? "Unable to create booking");
        setSubmitting(false);
        return;
      }

      if (payOnline && isDevSandbox && data.paymentIntent) {
        setPendingSandbox({
          bookingRef: data.booking.bookingRef,
          confirmationToken: data.confirmationToken,
          intentId: data.paymentIntent.intentId,
          method: onlineMethod,
        });
        setSubmitting(false);
        return;
      }

      router.push(
        `/booking/${encodeURIComponent(data.booking.bookingRef)}?token=${encodeURIComponent(
          data.confirmationToken
        )}`
      );
    } catch {
      setSubmitError("Network error while creating reservation");
      setSubmitting(false);
    }
  }

  async function handleSandboxComplete() {
    if (!pendingSandbox) return;
    setSandboxCompleting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/payments/sandbox/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingRef: pendingSandbox.bookingRef,
          confirmationToken: pendingSandbox.confirmationToken,
          paymentMethod: pendingSandbox.method,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };

      if (!res.ok || !data.ok) {
        setSubmitError(data.error?.message ?? "Sandbox payment verification failed");
        setSandboxCompleting(false);
        return;
      }

      router.push(
        `/booking/${encodeURIComponent(pendingSandbox.bookingRef)}?token=${encodeURIComponent(
          pendingSandbox.confirmationToken
        )}`
      );
    } catch {
      setSubmitError("Network error while verifying sandbox payment");
      setSandboxCompleting(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        {/* Progress Stepper */}
        <ol className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-2">
          {[
            { id: 1 as const, label: t.step1Title },
            { id: 2 as const, label: t.step2Title },
            { id: 3 as const, label: t.step3Title },
          ].map((item) => {
            const active = step === item.id;
            const completed = step > item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={Boolean(pendingSandbox)}
                  onClick={() => {
                    if (item.id < step) setStep(item.id);
                  }}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#121212] text-[#FAF8F5]"
                      : completed
                        ? "bg-[#FAF8F5] text-[#121212]"
                        : "text-[#5A5A5A]"
                  }`}
                >
                  {completed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#C5A059]" />
                  ) : null}
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {submitError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {submitError}
          </div>
        ) : null}

        {/* Step 1: Stay Summary & Promo */}
        {step === 1 ? (
          <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
            <h2 className="font-editorial text-xl font-semibold text-[#121212]">
              {t.step1Title}
            </h2>

            <div className="grid gap-4 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#5A5A5A]">{t.searchCheckIn}</p>
                <p className="mt-0.5 font-medium text-[#121212] tabular-nums">
                  {formatDateLocalized(checkInDate, locale)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5A5A5A]">{t.searchCheckOut}</p>
                <p className="mt-0.5 font-medium text-[#121212] tabular-nums">
                  {formatDateLocalized(checkOutDate, locale)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5A5A5A]">{t.occupancyLabel}</p>
                <p className="mt-0.5 font-medium text-[#121212] tabular-nums">
                  {adults} {t.adultsLabel}
                  {childrenCount > 0
                    ? ` · ${childrenCount} ${t.childrenLabel}`
                    : ""}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5A5A5A]">{t.nightsCountLabel}</p>
                <p className="mt-0.5 font-medium text-[#121212] tabular-nums">
                  {breakdown.nights}
                </p>
              </div>
            </div>

            {enablePromoCodes ? (
              <div className="space-y-2 border-t border-[#E8E3DC] pt-4">
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C5A059]" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder={t.promoPlaceholder}
                      className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] py-2.5 ps-9 pe-3 text-sm text-[#121212] uppercase focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
                    />
                  </div>

                  {breakdown.promoCode ? (
                    <button
                      type="button"
                      disabled={promoLoading}
                      onClick={() => {
                        setPromoInput("");
                        void applyPromoCode(null);
                      }}
                      className="rounded-xl border border-[#E8E3DC] px-4 py-2.5 text-xs font-medium text-[#121212] hover:border-[#121212]"
                    >
                      {t.removePromo}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={promoLoading || !promoInput.trim()}
                      onClick={() => void applyPromoCode(promoInput.trim())}
                      className="rounded-xl bg-[#121212] px-5 py-2.5 text-xs font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A] disabled:opacity-40"
                    >
                      {t.applyPromo}
                    </button>
                  )}
                </div>

                {promoFeedback ? (
                  <p
                    className={`text-xs ${
                      promoFeedback.type === "success"
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {promoFeedback.text}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-full bg-[#121212] px-7 py-3 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A]"
              >
                {t.continueStep}
              </button>
            </div>
          </section>
        ) : null}

        {/* Step 2: Guest Details */}
        {step === 2 ? (
          <section className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
            <h2 className="font-editorial text-xl font-semibold text-[#121212]">
              {t.step2Title}
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="guestFullName"
                className="block text-xs font-medium text-[#5A5A5A]"
              >
                {t.guestFullNameLabel} *
              </label>
              <input
                id="guestFullName"
                type="text"
                required
                value={guestFullName}
                onChange={(e) => setGuestFullName(e.target.value)}
                placeholder={t.guestFullNamePlaceholder}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
              />
              {fieldErrors.guestFullName ? (
                <p className="text-xs text-rose-700">
                  {fieldErrors.guestFullName}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="phoneLocal"
                className="block text-xs font-medium text-[#5A5A5A]"
              >
                {t.guestPhoneLabel} *
              </label>
              <div className="grid grid-cols-12 gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="col-span-5 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-2.5 text-xs text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {locale === "ar" ? c.labelAr : c.labelEn}
                    </option>
                  ))}
                </select>
                <input
                  id="phoneLocal"
                  type="tel"
                  dir="ltr"
                  required
                  value={phoneLocal}
                  onChange={(e) => setPhoneLocal(e.target.value)}
                  placeholder="55 123 4567"
                  className="col-span-7 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] tabular-nums focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              {fieldErrors.phoneLocal ? (
                <p className="text-xs text-rose-700">{fieldErrors.phoneLocal}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="guestEmail"
                  className="block text-xs font-medium text-[#5A5A5A]"
                >
                  {t.guestEmailLabel} *
                </label>
                <input
                  id="guestEmail"
                  type="email"
                  dir="ltr"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
                />
                {fieldErrors.guestEmail ? (
                  <p className="text-xs text-rose-700">{fieldErrors.guestEmail}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="arrivalTime"
                  className="block text-xs font-medium text-[#5A5A5A]"
                >
                  {t.arrivalTimeLabel}
                </label>
                <input
                  id="arrivalTime"
                  type="text"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  placeholder={t.arrivalTimePlaceholder}
                  className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="specialRequests"
                className="block text-xs font-medium text-[#5A5A5A]"
              >
                {t.specialRequestsLabel}
              </label>
              <textarea
                id="specialRequests"
                rows={3}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder={t.specialRequestsPlaceholder}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#121212] focus:border-[#C5A059] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-full border border-[#E8E3DC] px-6 py-2.5 text-sm font-medium text-[#121212] hover:border-[#121212]"
              >
                {t.backStep}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateGuestStep()) setStep(3);
                }}
                className="rounded-full bg-[#121212] px-7 py-3 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A]"
              >
                {t.continueStep}
              </button>
            </div>
          </section>
        ) : null}

        {/* Step 3: Payment Choice & Confirmation */}
        {step === 3 && !pendingSandbox ? (
          <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
            <h2 className="font-editorial text-xl font-semibold text-[#121212]">
              {t.paymentChoiceTitle}
            </h2>

            {!enableOnlinePayments ? (
              <div className="rounded-xl border border-[#C5A059]/40 bg-[#FAF8F5] p-3 text-xs text-[#5A5A5A]">
                {t.onlineDisabledNotice}
              </div>
            ) : null}

            <div className="space-y-3">
              {enableOnlinePayments ? (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                    paymentMode === "ONLINE"
                      ? "border-[#121212] bg-[#FAF8F5]"
                      : "border-[#E8E3DC] bg-[#FFFFFF] hover:border-[#C5A059]"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    checked={paymentMode === "ONLINE"}
                    onChange={() => setPaymentMode("ONLINE")}
                    className="mt-1 accent-[#121212]"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2 font-medium text-[#121212]">
                      <CreditCard className="h-4 w-4 text-[#C5A059]" />
                      <span>{t.payOnlineTitle}</span>
                    </div>
                    <p className="text-xs text-[#5A5A5A]">{t.payOnlineDesc}</p>

                    {paymentMode === "ONLINE" ? (
                      <div className="pt-3">
                        <p className="mb-2 text-[11px] font-medium text-[#5A5A5A]">
                          {t.selectOnlineMethod}
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: "MADA", label: "Mada | مدى" },
                              { id: "ONLINE_CARD", label: "Visa / Mastercard" },
                              { id: "APPLE_PAY", label: "Apple Pay" },
                            ] as const
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setOnlineMethod(m.id)}
                              className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                                onlineMethod === m.id
                                  ? "border-[#121212] bg-[#121212] text-[#FAF8F5]"
                                  : "border-[#E8E3DC] bg-[#FFFFFF] text-[#121212]"
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </label>
              ) : null}

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                  paymentMode === "RECEPTION"
                    ? "border-[#121212] bg-[#FAF8F5]"
                    : "border-[#E8E3DC] bg-[#FFFFFF] hover:border-[#C5A059]"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMode"
                  checked={paymentMode === "RECEPTION"}
                  onChange={() => setPaymentMode("RECEPTION")}
                  className="mt-1 accent-[#121212]"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-medium text-[#121212]">
                    <Hotel className="h-4 w-4 text-[#C5A059]" />
                    <span>{t.payReceptionTitle}</span>
                  </div>
                  <p className="text-xs text-[#5A5A5A]">{t.payReceptionDesc}</p>
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep(2)}
                className="rounded-full border border-[#E8E3DC] px-6 py-2.5 text-sm font-medium text-[#121212] hover:border-[#121212]"
              >
                {t.backStep}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmBooking()}
                className="inline-flex items-center gap-2 rounded-full bg-[#121212] px-7 py-3 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A] disabled:opacity-50"
              >
                <Lock className="h-4 w-4 text-[#C5A059]" />
                <span>
                  {submitting ? t.creatingBookingBtn : t.completeBookingBtn}
                </span>
              </button>
            </div>
          </section>
        ) : null}

        {/* Dev-only Sandbox Verified Webhook Drawer */}
        {pendingSandbox ? (
          <section className="space-y-4 rounded-2xl border border-[#C5A059] bg-[#FFFFFF] p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
              <Sparkles className="h-4 w-4 text-[#C5A059]" />
              <span>{t.sandboxPaymentTitle}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#5A5A5A]">
              {t.sandboxPaymentBody}
            </p>
            <div className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3 text-xs text-[#5A5A5A] space-y-1">
              <p>
                Ref: <code className="text-[#121212]">{pendingSandbox.bookingRef}</code>
              </p>
              <p>
                Intent: <code className="text-[#121212]">{pendingSandbox.intentId}</code>
              </p>
            </div>
            <button
              type="button"
              disabled={sandboxCompleting}
              onClick={() => void handleSandboxComplete()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#121212] px-6 py-3.5 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-[#C5A059]" />
              <span>
                {sandboxCompleting
                  ? t.sandboxProcessingBtn
                  : t.sandboxConfirmBtn}
              </span>
            </button>
          </section>
        ) : null}
      </div>

      {/* Authoritative Server-Calculated Summary Sidebar */}
      <aside className="lg:col-span-5">
        <div className="sticky top-24 space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
          <div className="border-b border-[#E8E3DC] pb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C5A059]">
              {t.stickyPriceTitle}
            </p>
            <h3 className="font-editorial mt-1 text-xl font-semibold text-[#121212]">
              {roomName}
            </h3>
            <p className="mt-1 text-xs text-[#5A5A5A] tabular-nums">
              {formatDateLocalized(checkInDate, locale)} →{" "}
              {formatDateLocalized(checkOutDate, locale)} ({breakdown.nights}{" "}
              {t.nightsCountLabel})
            </p>
          </div>

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between text-[#5A5A5A]">
              <dt>
                {formatCurrency(breakdown.nightlyRate, breakdown.currency, locale)} ×{" "}
                <span className="tabular-nums">{breakdown.nights}</span>
              </dt>
              <dd className="text-[#121212] tabular-nums">
                {formatCurrency(breakdown.roomSubtotal, breakdown.currency, locale)}
              </dd>
            </div>

            {breakdown.discountAmount > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <dt>
                  {t.promoDiscountLabel} ({breakdown.promoCode})
                </dt>
                <dd className="tabular-nums">
                  -{formatCurrency(breakdown.discountAmount, breakdown.currency, locale)}
                </dd>
              </div>
            ) : null}

            <div className="flex justify-between text-[#5A5A5A]">
              <dt>{t.municipalityFeeLabel}</dt>
              <dd className="tabular-nums">
                {formatCurrency(
                  breakdown.municipalityFee,
                  breakdown.currency,
                  locale
                )}
              </dd>
            </div>

            <div className="flex justify-between text-[#5A5A5A]">
              <dt>{t.vatLabel}</dt>
              <dd className="tabular-nums">
                {formatCurrency(breakdown.vatAmount, breakdown.currency, locale)}
              </dd>
            </div>

            <div className="flex justify-between border-t border-[#E8E3DC] pt-3 text-base font-semibold text-[#121212]">
              <dt>{t.totalAmountLabel}</dt>
              <dd className="tabular-nums">
                {formatCurrency(breakdown.totalAmount, breakdown.currency, locale)}
              </dd>
            </div>
          </dl>

          <p className="text-[11px] text-[#5A5A5A]">{t.taxesIncludedNote}</p>
        </div>
      </aside>
    </div>
  );
}
