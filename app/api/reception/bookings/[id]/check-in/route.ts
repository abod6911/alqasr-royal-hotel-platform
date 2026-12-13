import { NextResponse } from "next/server";
import { z } from "zod";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import {
  ValidationError,
  getClientIp,
  getPublicAppUrl,
  requireRole,
  withApiErrorHandling,
} from "@/lib/security";
import { generateQrDataUrl } from "@/lib/security/qr";
import { checkInBooking } from "@/services/booking.service";

const checkInSchema = z.object({
  roomId: z.string().uuid(),
});

export const POST = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(
      ["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"],
      {
        targetEntity: "bookings",
        targetId: id,
        ipAddress,
        userAgent: req.headers.get("user-agent"),
      }
    );

    const body = await req.json().catch(() => null);
    const parsed = checkInSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("A valid physical roomId is required");
    }

    const { booking, staySession } = await checkInBooking({
      bookingId: id,
      roomId: parsed.data.roomId,
      actor,
      ipAddress,
    });

    const appUrl = getPublicAppUrl().replace(/\/+$/, "");
    const signedCheckInUrl = `${appUrl}/room/${encodeURIComponent(
      staySession.roomNumber
    )}?token=${encodeURIComponent(staySession.signedToken)}`;
    const qrCodeDataUrl = await generateQrDataUrl(signedCheckInUrl);

    emitRealtimeEvent("reception:bookings", {
      type: "BOOKINGS_CHANGED",
      targetId: booking.id,
      roomNumber: staySession.roomNumber,
      status: booking.bookingStatus,
    });

    return NextResponse.json({
      ok: true,
      booking: {
        id: booking.id,
        bookingRef: booking.bookingRef,
        bookingStatus: booking.bookingStatus,
        assignedRoomId: booking.assignedRoomId,
      },
      welcomeSlip: {
        roomNumber: staySession.roomNumber,
        guestFullName: booking.guestFullName,
        bookingRef: booking.bookingRef,
        checkOutDate: booking.checkOutDate.toISOString().slice(0, 10),
        plainPin: staySession.plainPin,
        signedCheckInUrl,
        qrCodeDataUrl,
        expiresAt: staySession.expiresAt.toISOString(),
      },
    });
  }
);
