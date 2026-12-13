import { NextResponse } from "next/server";
import { z } from "zod";
import { assertNotInMaintenance } from "@/lib/feature-flags";
import {
  getDefaultSearchDates,
  getPublicRoomTypesWithAvailability,
} from "@/lib/public/catalog";
import { ValidationError, withApiErrorHandling } from "@/lib/security";
import { calculateNightsCount, computeStayPriceBreakdown } from "@/services/pricing.service";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  adults: z.coerce.number().int().min(1).max(12).default(2),
  children: z.coerce.number().int().min(0).max(12).default(0),
  roomTypeId: z.string().uuid().optional(),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await assertNotInMaintenance();

  const url = new URL(req.url);
  const parsed = querySchema.safeParse({
    checkIn: url.searchParams.get("checkIn") ?? undefined,
    checkOut: url.searchParams.get("checkOut") ?? undefined,
    adults: url.searchParams.get("adults") ?? undefined,
    children: url.searchParams.get("children") ?? undefined,
    roomTypeId: url.searchParams.get("roomTypeId") ?? undefined,
  });

  if (!parsed.success) {
    throw new ValidationError("Invalid availability search parameters");
  }

  const defaults = getDefaultSearchDates();
  const checkInDate = parsed.data.checkIn ?? defaults.checkInDate;
  const checkOutDate = parsed.data.checkOut ?? defaults.checkOutDate;
  const nights = calculateNightsCount(checkInDate, checkOutDate);

  const { rooms, source } = await getPublicRoomTypesWithAvailability({
    checkInDate,
    checkOutDate,
    adults: parsed.data.adults,
    children: parsed.data.children,
  });

  const filtered = parsed.data.roomTypeId
    ? rooms.filter((r) => r.id === parsed.data.roomTypeId)
    : rooms;

  return NextResponse.json({
    ok: true,
    source,
    search: {
      checkInDate,
      checkOutDate,
      nights,
      adults: parsed.data.adults,
      children: parsed.data.children,
    },
    rooms: filtered.map((room) => ({
      ...room,
      quote: computeStayPriceBreakdown({
        nightlyRate: room.basePrice,
        nights,
        promoEnabled: false,
      }),
    })),
  });
});
