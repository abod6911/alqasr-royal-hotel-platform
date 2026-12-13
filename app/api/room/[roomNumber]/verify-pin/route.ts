import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ValidationError,
  getClientIp,
  setRoomSessionCookie,
  withApiErrorHandling,
} from "@/lib/security";
import { verifyRoomPinAccess } from "@/services/stay-session.service";

const verifyPinSchema = z.object({
  pin: z.string().trim().regex(/^\d{6}$/, "PIN must be 6 digits"),
});

export const POST = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ roomNumber: string }> }
  ) => {
    const { roomNumber } = await context.params;
    const ipAddress = getClientIp(req);
    const userAgent = req.headers.get("user-agent");

    const body = await req.json().catch(() => null);
    const parsed = verifyPinSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("A 6-digit PIN is required");
    }

    const session = await verifyRoomPinAccess({
      roomNumber,
      pin: parsed.data.pin,
      ipAddress,
      userAgent,
    });

    await setRoomSessionCookie(
      {
        sid: session.staySessionId,
        rid: session.roomId,
        rm: session.roomNumber,
        bid: session.bookingId,
      },
      session.expiresAt
    );

    return NextResponse.json({
      ok: true,
      stay: {
        roomNumber: session.roomNumber,
        bookingRef: session.bookingRef,
        guestFullName: session.guestFullName,
        expiresAt: session.expiresAt.toISOString(),
      },
    });
  }
);
