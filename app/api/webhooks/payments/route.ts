import { NextResponse } from "next/server";
import { getClientIp, withApiErrorHandling } from "@/lib/security";
import { processVerifiedPaymentWebhook } from "@/services/payments";

export const POST = withApiErrorHandling(async (req: Request) => {
  const rawBody = await req.text();
  const ipAddress = getClientIp(req);
  const userAgent = req.headers.get("user-agent");

  const result = await processVerifiedPaymentWebhook(rawBody, req.headers, {
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    ok: true,
    alreadyProcessed: result.alreadyProcessed,
    bookingRef: result.booking.bookingRef,
    bookingStatus: result.booking.bookingStatus,
    paymentStatus: result.booking.paymentStatus,
    paymentReference: result.booking.paymentReference,
  });
});
