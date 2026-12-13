import { NextResponse } from "next/server";
import { z } from "zod";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import {
  ValidationError,
  getClientIp,
  requireRole,
  withApiErrorHandling,
} from "@/lib/security";
import { recordReceptionPayment } from "@/services/payment.service";

const payBodySchema = z.object({
  paymentMethod: z.enum(["CASH", "POS_CARD", "POS_TERMINAL", "MADA", "BANK_TRANSFER"]),
  paymentReference: z.string().trim().max(128).optional(),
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
    const parsed = payBodySchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid payment details", parsed.error.flatten());
    }

    const updated = await recordReceptionPayment({
      bookingId: id,
      paymentMethod: parsed.data.paymentMethod,
      paymentReference: parsed.data.paymentReference,
      actor,
      ipAddress,
    });

    emitRealtimeEvent("reception:bookings", {
      type: "BOOKINGS_CHANGED",
      targetId: updated.id,
      status: updated.paymentStatus,
    });

    return NextResponse.json({
      ok: true,
      booking: {
        id: updated.id,
        bookingRef: updated.bookingRef,
        bookingStatus: updated.bookingStatus,
        paymentStatus: updated.paymentStatus,
        paymentMethod: updated.paymentMethod,
        paidAt: updated.paidAt?.toISOString() ?? null,
      },
    });
  }
);
