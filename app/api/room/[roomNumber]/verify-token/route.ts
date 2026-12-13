import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  getClientIp,
  roomPinRateLimiter,
  sanitizeRoomNumber,
  setRoomSessionCookie,
} from "@/lib/security";
import { verifySignedRoomToken } from "@/services/stay-session.service";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ roomNumber: string }> }
) {
  const { roomNumber: rawRoom } = await context.params;
  const roomNumber = sanitizeRoomNumber(rawRoom);
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const ipAddress = getClientIp(req);

  const errorRedirect = () =>
    NextResponse.redirect(
      new URL(
        `/room/${encodeURIComponent(roomNumber || "000")}?error=invalid_token`,
        req.url
      )
    );

  if (!roomNumber || !token) {
    return errorRedirect();
  }

  try {
    await enforceRateLimit(roomPinRateLimiter, `token:${roomNumber}:${ipAddress}`);
    const session = await verifySignedRoomToken({
      roomNumber,
      token,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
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

    return NextResponse.redirect(
      new URL(`/room/${encodeURIComponent(session.roomNumber)}`, req.url)
    );
  } catch {
    return errorRedirect();
  }
}
