import { NextResponse } from "next/server";
import { assertNotInMaintenance } from "@/lib/feature-flags";
import {
  ValidationError,
  bookingRateLimiter,
  createBookingAccessToken,
  enforceRateLimit,
  getClientIp,
  withApiErrorHandling,
} from "@/lib/security";
import { createBooking, createBookingSchema } from "@/services/booking.service";
import { initiateOnlinePayment } from "@/services/payment.service";
import type { OnlinePaymentMethod } from "@/services/payments";

export const POST = withApiErrorHandling(async (req: Request) => {
  await assertNotInMaintenance();

  const ipAddress = getClientIp(req);
  const userAgent = req.headers.get("user-agent");

  await enforceRateLimit(
    bookingRateLimiter,
    ipAddress,
    "Too many booking requests. Please wait a minute before trying again."
  );

  const body = await req.json().catch(() => null);
  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid booking submission", parsed.error.flatten());
  }

  const booking = await createBooking(parsed.data, {
    ipAddress,
    userAgent,
  });

  let paymentIntent: {
    provider: string;
    intentId: string;
    status: string;
    checkoutUrl: string | null;
  } | null = null;

  if (parsed.data.payOnline) {
    const requestedMethod = parsed.data.paymentMethod;
    const onlineMethod: OnlinePaymentMethod =
      requestedMethod === "APPLE_PAY" ||
      requestedMethod === "MADA" ||
      requestedMethod === "ONLINE_CARD"
        ? requestedMethod
        : "ONLINE_CARD";

    const initiated = await initiateOnlinePayment({
      bookingId: booking.id,
      paymentMethod: onlineMethod,
      ipAddress,
    });
    paymentIntent = initiated.intent;
  }

  const confirmationToken = createBookingAccessToken({
    bookingId: booking.id,
    bookingRef: booking.bookingRef,
  });

  const response = NextResponse.json(
    {
      ok: true,
      booking: {
        bookingRef: booking.bookingRef,
        bookingStatus: booking.bookingStatus,
        paymentStatus: booking.paymentStatus,
        totalAmount: booking.totalAmount.toString(),
        currency: "SAR",
      },
      confirmationToken,
      paymentIntent,
    },
    { status: 201 }
  );

  response.cookies.set(
    "hotel_booking_receipt",
    `${booking.bookingRef}:${confirmationToken}`,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    }
  );

  return response;
});
