import { prisma } from "@/lib/db/prisma";
import { isFeatureEnabled, requireFeatureFlag } from "@/lib/feature-flags";
import { NotFoundError, ValidationError } from "@/lib/security";
import { checkRoomTypeAvailability } from "./booking.service";

export const MUNICIPALITY_FEE_RATE = 0.05; // 5%
export const VAT_RATE = 0.15; // 15%

export interface PromoRule {
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minNights?: number;
  minSubtotal?: number;
  descriptionAr: string;
  descriptionEn: string;
}

const PROMO_REGISTRY: Record<string, PromoRule> = {
  ALQASR10: {
    code: "ALQASR10",
    type: "PERCENT",
    value: 10,
    descriptionAr: "خصم 10% للحجز المباشر",
    descriptionEn: "10% Direct Booking Privilege",
  },
  ROYAL15: {
    code: "ROYAL15",
    type: "PERCENT",
    value: 15,
    minNights: 3,
    descriptionAr: "خصم 15% للإقامات من 3 ليالٍ فأكثر",
    descriptionEn: "15% Extended Stay Offer (3+ nights)",
  },
  WELCOME200: {
    code: "WELCOME200",
    type: "FIXED",
    value: 200,
    minSubtotal: 1500,
    descriptionAr: "خصم ترحيبي بقيمة 200 ر.س",
    descriptionEn: "200 SAR Welcome Privilege",
  },
};

export interface StayPriceBreakdown {
  nightlyRate: number;
  nights: number;
  roomSubtotal: number;
  promoCode: string | null;
  promoDescriptionAr: string | null;
  promoDescriptionEn: string | null;
  discountAmount: number;
  discountedSubtotal: number;
  municipalityFee: number;
  vatAmount: number;
  totalAmount: number;
  currency: string;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseDateOnlyUtc(isoDate: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    throw new ValidationError(`Invalid ISO date format: ${isoDate}`);
  }
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`Invalid calendar date: ${isoDate}`);
  }
  return date;
}

export function calculateNightsCount(checkInDate: string, checkOutDate: string): number {
  const checkIn = parseDateOnlyUtc(checkInDate);
  const checkOut = parseDateOnlyUtc(checkOutDate);
  if (checkOut <= checkIn) {
    throw new ValidationError("Check-out date must be after check-in date");
  }
  const diffDays = Math.round(
    (checkOut.getTime() - checkIn.getTime()) / (24 * 60 * 60 * 1000)
  );
  if (diffDays < 1 || diffDays > 60) {
    throw new ValidationError("Stay length must be between 1 and 60 nights");
  }
  return diffDays;
}

/**
 * Pure deterministic server-side pricing formula.
 * Computes room subtotal, validated promo discount, 5% municipality fee, and 15% VAT.
 */
export function computeStayPriceBreakdown(input: {
  nightlyRate: number;
  nights: number;
  promoCode?: string | null;
  promoEnabled: boolean;
  currency?: string;
}): StayPriceBreakdown {
  if (!Number.isFinite(input.nightlyRate) || input.nightlyRate < 0) {
    throw new ValidationError("Invalid nightly rate");
  }
  if (!Number.isInteger(input.nights) || input.nights < 1 || input.nights > 60) {
    throw new ValidationError("Invalid nights count");
  }

  const nightlyRate = roundMoney(input.nightlyRate);
  const roomSubtotal = roundMoney(nightlyRate * input.nights);

  let appliedCode: string | null = null;
  let promoDescriptionAr: string | null = null;
  let promoDescriptionEn: string | null = null;
  let discountAmount = 0;

  const rawCode = input.promoCode?.trim().toUpperCase();
  if (rawCode) {
    if (!input.promoEnabled) {
      throw new ValidationError("Promo codes are currently disabled");
    }
    const rule = PROMO_REGISTRY[rawCode];
    if (!rule) {
      throw new ValidationError("Invalid promo code");
    }
    if (rule.minNights && input.nights < rule.minNights) {
      throw new ValidationError(
        `Promo code ${rule.code} requires at least ${rule.minNights} nights`
      );
    }
    if (rule.minSubtotal && roomSubtotal < rule.minSubtotal) {
      throw new ValidationError(
        `Promo code ${rule.code} requires a minimum room subtotal of ${rule.minSubtotal} SAR`
      );
    }

    discountAmount =
      rule.type === "PERCENT"
        ? roundMoney((roomSubtotal * rule.value) / 100)
        : roundMoney(Math.min(roomSubtotal, rule.value));

    appliedCode = rule.code;
    promoDescriptionAr = rule.descriptionAr;
    promoDescriptionEn = rule.descriptionEn;
  }

  const discountedSubtotal = roundMoney(Math.max(0, roomSubtotal - discountAmount));
  const municipalityFee = roundMoney(discountedSubtotal * MUNICIPALITY_FEE_RATE);
  const vatAmount = roundMoney((discountedSubtotal + municipalityFee) * VAT_RATE);
  const totalAmount = roundMoney(discountedSubtotal + municipalityFee + vatAmount);

  return {
    nightlyRate,
    nights: input.nights,
    roomSubtotal,
    promoCode: appliedCode,
    promoDescriptionAr,
    promoDescriptionEn,
    discountAmount,
    discountedSubtotal,
    municipalityFee,
    vatAmount,
    totalAmount,
    currency: input.currency ?? "SAR",
  };
}

/**
 * Authoritative DB-backed price quote for checkout & price preview cards.
 */
export async function calculateAuthoritativeQuote(input: {
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
  promoCode?: string | null;
}): Promise<{
  roomType: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
  };
  availability: {
    available: boolean;
    remainingRooms: number;
    totalBookableRooms: number;
  };
  breakdown: StayPriceBreakdown;
}> {
  const nights = calculateNightsCount(input.checkInDate, input.checkOutDate);
  const hasPromo = Boolean(input.promoCode && input.promoCode.trim().length > 0);
  if (hasPromo) {
    await requireFeatureFlag("enable_promo_codes");
  }
  const promoEnabled = hasPromo ? true : await isFeatureEnabled("enable_promo_codes");

  const [roomType, settings, availability] = await Promise.all([
    prisma.roomType.findUnique({
      where: { id: input.roomTypeId },
      select: {
        id: true,
        slug: true,
        nameAr: true,
        nameEn: true,
        basePrice: true,
        isActive: true,
      },
    }),
    prisma.hotelSettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
    checkRoomTypeAvailability({
      roomTypeId: input.roomTypeId,
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
    }),
  ]);

  if (!roomType || !roomType.isActive) {
    throw new NotFoundError("Selected room type is not available");
  }

  const breakdown = computeStayPriceBreakdown({
    nightlyRate: Number(roomType.basePrice),
    nights,
    promoCode: input.promoCode,
    promoEnabled,
    currency: settings?.currency ?? "SAR",
  });

  return {
    roomType: {
      id: roomType.id,
      slug: roomType.slug,
      nameAr: roomType.nameAr,
      nameEn: roomType.nameEn,
    },
    availability: {
      available: availability.available,
      remainingRooms: availability.remainingRooms,
      totalBookableRooms: availability.totalBookableRooms,
    },
    breakdown,
  };
}
