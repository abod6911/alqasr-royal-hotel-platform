import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import {
  getClientIp,
  requireRole,
  withApiErrorHandling,
} from "@/lib/security";
import { checkOutBooking } from "@/services/booking.service";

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

    const existing = await prisma.booking.findUnique({
      where: { id },
      select: {
        assignedRoom: { select: { roomNumber: true } },
      },
    });

    const updated = await checkOutBooking({
      bookingId: id,
      actor,
      ipAddress,
    });

    const roomNumber = existing?.assignedRoom?.roomNumber;
    emitRealtimeEvent("reception:bookings", {
      type: "BOOKINGS_CHANGED",
      targetId: updated.id,
      roomNumber,
      status: updated.bookingStatus,
    });
    emitRealtimeEvent("reception:requests", {
      type: "NEW_HOUSEKEEPING",
      roomNumber,
    });
    if (roomNumber) {
      emitRealtimeEvent(`room:${roomNumber}`, {
        type: "SESSION_REVOKED",
        roomNumber,
      });
    }

    return NextResponse.json({
      ok: true,
      booking: {
        id: updated.id,
        bookingRef: updated.bookingRef,
        bookingStatus: updated.bookingStatus,
      },
    });
  }
);
