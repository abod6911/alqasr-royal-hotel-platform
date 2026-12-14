import { NextResponse } from "next/server";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import {
  computeContrastForeground,
  resolveButtonRadiusCss,
} from "@/lib/live-config/theme";
import {
  getPublicHotelSettings,
  getPublicRoomTypesWithAvailability,
} from "@/lib/public/catalog";
import { withApiErrorHandling } from "@/lib/security";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export const GET = withApiErrorHandling(async (req: Request) => {
  const origin = new URL(req.url).origin;
  const [hotel, flags, { rooms }] = await Promise.all([
    getPublicHotelSettings(),
    getAllFeatureFlags(),
    getPublicRoomTypesWithAvailability(),
  ]);

  return NextResponse.json(
    {
      ok: true,
      generatedAt: new Date().toISOString(),
      hotel,
      flags,
      themeTokens: {
        "--brand-primary": hotel.primaryColor,
        "--brand-accent": hotel.accentColor,
        "--brand-primary-fg": computeContrastForeground(hotel.primaryColor),
        "--brand-radius": resolveButtonRadiusCss(hotel.customization.buttonRadius),
        animationStyle: hotel.customization.animationStyle,
      },
      rooms: rooms.map((r) => ({
        id: r.id,
        slug: r.slug,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        descriptionAr: r.descriptionAr,
        descriptionEn: r.descriptionEn,
        basePrice: r.basePrice,
        maxAdults: r.maxAdults,
        maxChildren: r.maxChildren,
        sizeSqm: r.sizeSqm,
        bedType: r.bedType,
        viewType: r.viewType,
        amenities: r.amenities,
        images: r.images,
        panoramaUrl: flags.enable_360_room_tour ? r.panoramaUrl : null,
        cancellationPolicyAr: r.cancellationPolicyAr,
        cancellationPolicyEn: r.cancellationPolicyEn,
      })),
      endpoints: {
        siteManifest: `${origin}/api/public/site-manifest`,
        liveConfig: `${origin}/api/public/live-config`,
        roomsAvailability: `${origin}/api/rooms/availability`,
        pricingQuote: `${origin}/api/pricing/quote`,
        createBooking: `${origin}/api/bookings`,
      },
    },
    { headers: CORS_HEADERS }
  );
});
