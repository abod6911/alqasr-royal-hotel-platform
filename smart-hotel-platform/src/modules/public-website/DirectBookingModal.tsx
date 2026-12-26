import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, CreditCard, ShieldCheck, Tag, X } from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { generateIdempotencyKey } from "../../services/guestSessionStorage";
import { classifySupabaseGuestError } from "../../services/supabaseGuestMappers";
import { createDirectBookingRemote } from "../../services/supabaseGuestService";
import type { RoomCategory } from "../../types/hotel";
import {
  PAYMENT_GATEWAYS,
  processModularPayment,
  type PaymentGatewayProvider,
} from "./paymentGateway";

interface DirectBookingModalProps {
  category: RoomCategory | null;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
  onClose: () => void;
}

const PROMO_CODES: Record<string, number> = {
  ROYAL15: 0.15,
  WELCOME10: 0.1,
};

export function DirectBookingModal({
  category,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  onClose,
}: DirectBookingModalProps) {
  const { state, dataMode, isSandboxDemo, hotelSlug, createDirectBooking } = useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { loc, t, lang } = useLanguage();
  const isAr = lang === "ar";

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guestsCount, setGuestsCount] = useState(initialGuests);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string>("");
  const [promoFeedback, setPromoFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [dateError, setDateError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [provider, setProvider] = useState<PaymentGatewayProvider>("moyasar");
  const bookingIdempotencyRef = useRef<string>(generateIdempotencyKey("bk"));
  const [confirmedRef, setConfirmedRef] = useState<{
    ref: string;
    room?: string;
    total: number;
    pendingPayment?: boolean;
  } | null>(null);

  useEffect(() => {
    bookingIdempotencyRef.current = generateIdempotencyKey("bk");
    setConfirmedRef(null);
    setSubmitError("");
    setDateError("");
    setPolicyAccepted(false);
    setSubmitting(false);
  }, [category?.id]);

  const availableRooms = useMemo(() => {
    if (!category) return [];
    return state.rooms.filter(
      (r) => r.categoryId === category.id && r.status === "available"
    );
  }, [state.rooms, category]);

  const nights = useMemo(() => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diff = Math.round((end.getTime() - start.getTime()) / 86_400_000);
    return Math.max(1, Number.isFinite(diff) ? diff : 1);
  }, [checkIn, checkOut]);

  if (!category) return null;

  const subtotal = category.nightlyRate * nights;
  const discountRate = PROMO_CODES[appliedPromo] ?? 0;
  const discountAmount = Math.round(subtotal * discountRate * 100) / 100;
  const taxable = subtotal - discountAmount;
  const vatAmount = Math.round(taxable * 0.15 * 100) / 100;
  const totalAmount = Math.round((taxable + vatAmount) * 100) / 100;

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoFeedback(null);
      return;
    }
    if (PROMO_CODES[code]) {
      setAppliedPromo(code);
      setPromoFeedback({
        kind: "success",
        text: isAr
          ? `تم تطبيق الكود ${code} (${Math.round(PROMO_CODES[code] * 100)}% خصم)`
          : `Code ${code} applied (${Math.round(PROMO_CODES[code] * 100)}% off)`,
      });
    } else {
      setAppliedPromo("");
      setPromoFeedback({
        kind: "error",
        text: isAr ? "كود الخصم غير صالح." : "Invalid promo code.",
      });
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !policyAccepted) return;
    if (!isSupabaseMode && availableRooms.length === 0) return;

    const startMs = new Date(checkIn).getTime();
    const endMs = new Date(checkOut).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      setDateError(
        isAr
          ? "يجب أن يكون تاريخ المغادرة بعد تاريخ الوصول."
          : "Check-out date must be after check-in date."
      );
      return;
    }
    setDateError("");
    setSubmitError("");
    setSubmitting(true);

    try {
      if (isSupabaseMode) {
        const result = await createDirectBookingRemote({
          hotelSlug,
          categoryId: category.id,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
          guestPhone: guestPhone.trim(),
          checkInDate: checkIn,
          checkOutDate: checkOut,
          guestsCount,
          paymentProvider: provider,
          promoCode: appliedPromo || undefined,
          policyAccepted: true,
          idempotencyKey: bookingIdempotencyRef.current,
        });

        setConfirmedRef({
          ref: result.booking_ref,
          total: result.total_amount,
          pendingPayment: result.payment_status === "pending_payment",
        });
        return;
      }

      const assignedRoom = availableRooms[0];
      const payment = isSandboxDemo
        ? { status: "pending_payment" as const }
        : await processModularPayment(provider, totalAmount);

      const created = createDirectBooking({
        categoryId: category.id,
        assignedRoomNumber: assignedRoom.roomNumber,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        checkIn,
        checkOut,
        nights,
        guestsCount,
        promoCode: appliedPromo || undefined,
        subtotal,
        discountAmount,
        vatAmount,
        totalAmount,
        paymentProvider: provider,
        paymentStatus: payment.status,
        policyAccepted: true,
      });

      setConfirmedRef({
        ref: isSandboxDemo ? `DEMO-${created.bookingRef}` : created.bookingRef,
        room: assignedRoom.roomNumber,
        total: totalAmount,
        pendingPayment: isSandboxDemo,
      });
    } catch (err) {
      const classified = classifySupabaseGuestError(err);
      switch (classified.code) {
        case "booking_disabled":
          setSubmitError(t("booking.disabledError"));
          break;
        case "invalid_dates":
          setDateError(
            isAr
              ? "يجب أن يكون تاريخ المغادرة بعد تاريخ الوصول."
              : "Check-out date must be after check-in date."
          );
          break;
        case "room_overlap":
          setSubmitError(t("booking.overlapError"));
          break;
        case "invalid_guests":
          setSubmitError(t("booking.invalidGuestsError"));
          break;
        case "network":
          setSubmitError(t("supabase.catalogErrorDesc"));
          break;
        default:
          setSubmitError(t("booking.genericError"));
          break;
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5">
      <div className="surface-elevated squircle-lg max-h-[92vh] w-full max-w-xl overflow-y-auto p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {loc(category.name)}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {category.nightlyRate} {state.settings.currency} /{" "}
              {isAr ? "ليلة" : "night"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedRef ? (
          <div className="space-y-4 py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h4 className="text-lg font-bold text-[var(--text-primary)]">
              {isAr ? "تم تأكيد الحجز المباشر!" : "Direct Booking Confirmed!"}
            </h4>
            <p className="text-xs text-[var(--text-secondary)]">
              {confirmedRef.room
                ? isAr
                  ? `مرجع الحجز ${confirmedRef.ref} • تم تخصيص الغرفة #${confirmedRef.room} وتحديث لوحة الإدارة فوراً.`
                  : `Ref ${confirmedRef.ref} • Room #${confirmedRef.room} assigned and synced live to Admin Dashboard.`
                : isAr
                ? `مرجع الحجز ${confirmedRef.ref}`
                : `Booking Ref ${confirmedRef.ref}`}
            </p>
            {confirmedRef.pendingPayment && (
              <div className="rounded-[12px] border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                {t("booking.pendingNotice")}
              </div>
            )}
            <div className="rounded-[16px] bg-[var(--bg-muted)] p-4 font-mono text-sm font-bold">
              {confirmedRef.total.toLocaleString()} {state.settings.currency}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-primary w-full rounded-[14px] py-3 text-sm font-bold"
            >
              {isAr ? "تم" : "Done"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--text-muted)]">
                  {isAr ? "تاريخ الوصول" : "Check-in"}
                </label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  required
                  className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--text-muted)]">
                  {isAr ? "تاريخ المغادرة" : "Check-out"}
                </label>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => {
                    setCheckOut(e.target.value);
                    setDateError("");
                  }}
                  required
                  className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--text-muted)]">
                  {isAr ? "عدد الضيوف" : "Guests"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={category.capacity}
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(Number(e.target.value) || 1)}
                  className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder={isAr ? "الاسم الكامل" : "Full Name"}
                className="rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs outline-none"
              />
              <input
                type="email"
                dir="ltr"
                required
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder={isAr ? "البريد الإلكتروني" : "Email Address"}
                className="rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs outline-none"
              />
              <input
                type="tel"
                dir="ltr"
                required
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder={isAr ? "رقم الجوال" : "Phone Number"}
                className="rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs outline-none"
              />
            </div>

            {dateError && (
              <p className="rounded-[10px] bg-red-500/12 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {dateError}
              </p>
            )}

            {submitError && (
              <p className="rounded-[10px] bg-red-500/12 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {submitError}
              </p>
            )}

            {/* Promo Code */}
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value);
                      if (promoFeedback) setPromoFeedback(null);
                    }}
                    placeholder={
                      isAr ? "كود خصم (مثال: ROYAL15)" : "Promo code (e.g. ROYAL15)"
                    }
                    className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] py-2 ps-8 pe-3 text-xs uppercase outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="rounded-[12px] border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold hover:bg-[var(--accent-soft)]"
                >
                  {isAr ? "تطبيق" : "Apply"}
                </button>
              </div>
              {promoFeedback && (
                <p
                  className={`text-[11px] font-semibold ${
                    promoFeedback.kind === "success"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-red-500"
                  }`}
                >
                  {promoFeedback.text}
                </p>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="space-y-1.5 rounded-[16px] bg-[var(--bg-muted)] p-4 text-xs">
              <div className="flex justify-between">
                <span>
                  {nights} {isAr ? "ليالي" : "nights"} × {category.nightlyRate}{" "}
                  {state.settings.currency}
                </span>
                <span className="font-semibold tabular-nums">
                  {subtotal.toLocaleString()} {state.settings.currency}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>
                    {isAr ? "خصم" : "Promo"} ({appliedPromo})
                  </span>
                  <span className="font-semibold tabular-nums">
                    -{discountAmount.toLocaleString()} {state.settings.currency}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[var(--text-muted)]">
                <span>{isAr ? "ضريبة القيمة المضافة (15%)" : "VAT (15%)"}</span>
                <span className="tabular-nums">
                  {vatAmount.toLocaleString()} {state.settings.currency}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--border-hairline)] pt-2 text-sm font-bold text-[var(--text-primary)]">
                <span>{isAr ? "الإجمالي النهائي" : "Total"}</span>
                <span className="tabular-nums">
                  {totalAmount.toLocaleString()} {state.settings.currency}
                </span>
              </div>
              {isSupabaseMode && (
                <p className="pt-1 text-[10px] text-[var(--text-muted)]">
                  {t("booking.livePricingNote")}
                </p>
              )}
            </div>

            {/* Modular Payment Gateway Hook */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <CreditCard className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                <span>{isAr ? "بوابة الدفع" : "Payment Method"}</span>
              </label>
              <select
                value={provider}
                onChange={(e) =>
                  setProvider(e.target.value as PaymentGatewayProvider)
                }
                className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs font-semibold outline-none"
              >
                {PAYMENT_GATEWAYS.map((gw) => (
                  <option key={gw.id} value={gw.id}>
                    {isAr ? gw.labelAr : gw.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {/* Mandatory Policy Agreement */}
            <label className="flex items-start gap-2.5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs">
              <input
                type="checkbox"
                checked={policyAccepted}
                onChange={(e) => setPolicyAccepted(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span className="leading-relaxed text-[var(--text-secondary)]">
                <ShieldCheck className="me-1 inline h-3.5 w-3.5 text-emerald-500" />
                {isAr
                  ? "أوافق إلكترونياً على سياسة الإلغاء والتأمين والأضرار الفندقية."
                  : "I digitally agree to the hotel cancellation, security deposit, and damage policy."}
              </span>
            </label>

            <button
              type="submit"
              disabled={
                !policyAccepted ||
                (!isSupabaseMode && availableRooms.length === 0) ||
                submitting
              }
              className="btn-primary w-full rounded-[14px] py-3.5 text-sm font-bold disabled:opacity-40"
            >
              {!isSupabaseMode && availableRooms.length === 0
                ? isAr
                  ? "لا توجد غرف متاحة حالياً"
                  : "Sold Out"
                : submitting
                ? isAr
                  ? "جارٍ تأكيد الحجز..."
                  : "Confirming Booking..."
                : isAr
                ? `تأكيد الحجز (${totalAmount.toLocaleString()} ${state.settings.currency})`
                : `Complete Direct Booking (${totalAmount.toLocaleString()} ${state.settings.currency})`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
