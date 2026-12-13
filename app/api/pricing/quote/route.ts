import { NextResponse } from "next/server";
import { z } from "zod";
import { assertNotInMaintenance } from "@/lib/feature-flags";
import {
  ValidationError,
  enforceRateLimit,
  getClientIp,
  pricingQuoteRateLimiter,
  withApiErrorHandling,
} from "@/lib/security";
import { calculateAuthoritativeQuote } from "@/services/pricing.service";

const quoteRequestSchema = z.object({
  roomTypeId: z.string().uuid(),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  promoCode: z.string().trim().max(32).optional(),
});

export const POST = withApiErrorHandling(async (req: Request) => {
  await assertNotInMaintenance();

  const ipAddress = getClientIp(req);
  await enforceRateLimit(pricingQuoteRateLimiter, ipAddress);

  const body = await req.json().catch(() => null);
  const parsed = quoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid quote request", parsed.error.flatten());
  }

  const quote = await calculateAuthoritativeQuote({
    roomTypeId: parsed.data.roomTypeId,
    checkInDate: parsed.data.checkInDate,
    checkOutDate: parsed.data.checkOutDate,
    promoCode: parsed.data.promoCode,
  });

  return NextResponse.json({
    ok: true,
    ...quote,
  });
});
