import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getPublicHotelSettings } from "@/lib/public/catalog";
import { guardPublicMaintenance } from "@/lib/public/maintenance";
import { sanitizePlainText, verifyBookingAccessToken } from "@/lib/security";
import {
  BookingReceipt,
  type ReceiptBookingView,
} from "@/components/public/booking-receipt";
import { BookingVerifyGate } from "@/components/public/booking-verify-gate";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";

export const dynamic = "force-dynamic";

export default async function BookingConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingRef: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  await guardPublicMaintenance();

  const [{ bookingRef: rawRef }, query, locale, hotel, onlineEnabled, cookieStore] =
    await Promise.all([
      params,
      searchParams,
      getLocaleFromCookies(),
      getPublicHotelSettings(),
      isFeatureEnabled("enable_online_payments"),
      cookies(),
    ]);

  const bookingRef = sanitizePlainText(rawRef, 40).toUpperCase();

  let token = query.token ?? "";
  if (!token) {
    const cookieVal = cookieStore.get("hotel_booking_receipt")?.value;
    if (cookieVal && cookieVal.startsWith(`${bookingRef}:`)) {
      token = cookieVal.slice(bookingRef.length + 1);
    }
  }

  const verifiedClaims = token
    ? verifyBookingAccessToken(token, bookingRef)
    : null;

  let receiptView: ReceiptBookingView | null = null;
  if (verifiedClaims) {
    const row = await prisma.booking
      .findUnique({
        where: { bookingRef },
        include: {
          roomType: { select: { nameAr: true, nameEn: true } },
        },
      })
      .catch(() => null);

    if (row) {
      receiptView = {
        bookingRef: row.bookingRef,
        bookingStatus: row.bookingStatus,
        paymentStatus: row.paymentStatus,
        paymentMethod: row.paymentMethod,
        paymentReference: row.paymentReference,
        roomTypeNameAr: row.roomType.nameAr,
        roomTypeNameEn: row.roomType.nameEn,
        guestFullName: row.guestFullName,
        guestPhone: row.guestPhone,
        guestEmail: row.guestEmail,
        checkInDate: row.checkInDate.toISOString().slice(0, 10),
        checkOutDate: row.checkOutDate.toISOString().slice(0, 10),
        adults: row.adults,
        children: row.children,
        specialRequests: row.specialRequests,
        totalAmount: row.totalAmount.toString(),
        currency: hotel.currency,
      };
    }
  }

  const canSimulateOnlinePay =
    process.env.NODE_ENV === "development" &&
    onlineEnabled &&
    receiptView?.paymentStatus === "UNPAID" &&
    receiptView?.bookingStatus !== "CANCELLED";

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#121212]">
      <SiteHeader locale={locale} hotel={hotel} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-12 sm:px-8">
        {receiptView ? (
          <BookingReceipt
            locale={locale}
            booking={receiptView}
            confirmationToken={token}
            canSimulateOnlinePay={canSimulateOnlinePay}
          />
        ) : (
          <BookingVerifyGate
            locale={locale}
            initialBookingRef={bookingRef}
            lockRef
          />
        )}
      </main>

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
