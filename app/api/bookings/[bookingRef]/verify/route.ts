import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  AuthError,
  ValidationError,
  bookingLookupRateLimiter,
  createBookingAccessToken,
  enforceRateLimit,
  getClientIp,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

const verifySchema = z.object({
  verification: z.string().trim().min(2).max(100),
});

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

function extractLastName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return (parts[parts.length - 1] ?? "").toLowerCase();
}

export const POST = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ bookingRef: string }> }
  ) => {
    const { bookingRef: rawRef } = await context.params;
    const bookingRef = sanitizePlainText(rawRef, 40).toUpperCase();
    const ipAddress = getClientIp(req);
    const userAgent = req.headers.get("user-agent");

    await enforceRateLimit(
      bookingLookupRateLimiter,
      `${ipAddress}:${bookingRef}`,
      "Too many verification attempts. Please wait a few minutes."
    );

    const body = await req.json().catch(() => null);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Phone number or guest last name is required");
    }

    const booking = await prisma.booking.findUnique({
      where: { bookingRef },
      select: {
        id: true,
        bookingRef: true,
        guestPhone: true,
        guestFullName: true,
      },
    });

    if (!booking) {
      await writeAuditLog({
        actorRole: "PUBLIC_GUEST",
        actionType: AUDIT_ACTIONS.BOOKING_LOOKUP_FAILED,
        targetEntity: "bookings",
        targetId: bookingRef,
        metadata: { reason: "REF_NOT_FOUND" },
        ipAddress,
        userAgent,
      });
      throw new AuthError("Verification details do not match this reservation");
    }

    const inputRaw = parsed.data.verification.trim();
    const inputDigits = normalizePhoneDigits(inputRaw);
    const storedDigits = normalizePhoneDigits(booking.guestPhone);

    const phoneMatches =
      inputDigits.length >= 6 &&
      (storedDigits === inputDigits ||
        storedDigits.endsWith(inputDigits) ||
        inputDigits.endsWith(storedDigits));

    const lastNameMatches =
      inputRaw.toLowerCase() === extractLastName(booking.guestFullName) ||
      inputRaw.toLowerCase() === booking.guestFullName.trim().toLowerCase();

    if (!phoneMatches && !lastNameMatches) {
      await writeAuditLog({
        actorRole: "PUBLIC_GUEST",
        actionType: AUDIT_ACTIONS.BOOKING_LOOKUP_FAILED,
        targetEntity: "bookings",
        targetId: booking.id,
        metadata: { bookingRef: booking.bookingRef, reason: "MISMATCH" },
        ipAddress,
        userAgent,
      });
      throw new AuthError("Verification details do not match this reservation");
    }

    const confirmationToken = createBookingAccessToken({
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
    });

    await writeAuditLog({
      actorRole: "PUBLIC_GUEST",
      actionType: AUDIT_ACTIONS.BOOKING_LOOKUP_VERIFIED,
      targetEntity: "bookings",
      targetId: booking.id,
      metadata: { bookingRef: booking.bookingRef },
      ipAddress,
      userAgent,
    });

    const response = NextResponse.json({
      ok: true,
      bookingRef: booking.bookingRef,
      confirmationToken,
    });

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
  }
);
