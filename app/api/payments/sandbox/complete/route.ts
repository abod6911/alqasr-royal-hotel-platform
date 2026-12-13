import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireFeatureFlag } from "@/lib/feature-flags";
import {
  AuthError,
  NotFoundError,
  ValidationError,
  getClientIp,
  verifyBookingAccessToken,
  withApiErrorHandling,
} from "@/lib/security";
import {
  processVerifiedPaymentWebhook,
  signSandboxWebhookPayload,
} from "@/services/payments";

const sandboxCompleteSchema = z.object({
  bookingRef: z.string().trim().min(6).max(64),
  confirmationToken: z.string().min(10),
  paymentMethod: z.enum(["ONLINE_CARD", "APPLE_PAY", "MADA"]).default("ONLINE_CARD"),
});

export const POST = withApiErrorHandling(async (req: Request) => {
  // Strictly disabled outside local development
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "NOT_FOUND",
          message: "Sandbox endpoint is unavailable outside development",
        },
      },
      { status: 404 }
    );
  }

  await requireFeatureFlag("enable_online_payments");

  const body = await req.json().catch(() => null);
  const parsed = sandboxCompleteSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid sandbox payment completion payload");
  }

  const bookingRef = parsed.data.bookingRef.toUpperCase();
  const tokenClaims = verifyBookingAccessToken(
    parsed.data.confirmationToken,
    bookingRef
  );
  if (!tokenClaims) {
    throw new AuthError("Invalid or expired booking confirmation token");
  }

  const booking = await prisma.booking.findUnique({
    where: { bookingRef },
    select: { id: true, bookingRef: true, totalAmount: true },
  });
  if (!booking) {
    throw new NotFoundError("Booking not found");
  }

  const eventPayload = {
    eventId: `sbx_evt_${crypto.randomBytes(6).toString("hex")}`,
    eventType: "payment.succeeded" as const,
    bookingRef: booking.bookingRef,
    paymentReference: `SBX-PAY-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
    paymentMethod: parsed.data.paymentMethod,
    amount: Number(booking.totalAmount),
    currency: "SAR",
    occurredAt: new Date().toISOString(),
  };

  const rawBody = JSON.stringify(eventPayload);
  const signature = signSandboxWebhookPayload(rawBody);
  const headers = new Headers({
    "content-type": "application/json",
    "x-payment-signature": signature,
  });

  const result = await processVerifiedPaymentWebhook(rawBody, headers, {
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  return NextResponse.json({
    ok: true,
    bookingRef: result.booking.bookingRef,
    bookingStatus: result.booking.bookingStatus,
    paymentStatus: result.booking.paymentStatus,
    paymentReference: result.booking.paymentReference,
  });
});
