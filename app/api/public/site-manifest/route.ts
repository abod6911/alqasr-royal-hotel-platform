import { NextResponse } from "next/server";
import { extractHotelsFromDirectory } from "@/lib/admin/hotels-registry";
import { prisma } from "@/lib/db/prisma";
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
  const url = new URL(req.url);
  const origin = url.origin;
  const hotelSlug = url.searchParams.get("hotel")?.trim().toLowerCase();

  const [baseHotel, flags, { rooms }, rawSettings] = await Promise.all([
    getPublicHotelSettings(),
    getAllFeatureFlags(),
    getPublicRoomTypesWithAvailability(),
    hotelSlug
      ? prisma.hotelSettings.findUnique({
          where: { id: "default" },
          select: {
            nameAr: true,
            nameEn: true,
            taglineAr: true,
            taglineEn: true,
            cityAr: true,
            cityEn: true,
            currency: true,
            primaryColor: true,
            accentColor: true,
            logoUrl: true,
            contactPhone: true,
            contactEmail: true,
            directoryInfo: true,
          },
        })
      : Promise.resolve(null),
  ]);

  let resolvedHotel = baseHotel;
  if (hotelSlug && rawSettings) {
    const registry = extractHotelsFromDirectory(rawSettings.directoryInfo, rawSettings);
    const matched = registry.find(
      (h) => h.slug === hotelSlug && h.status === "ACTIVE"
    );
    if (matched) {
      resolvedHotel = {
        ...baseHotel,
        nameAr: matched.nameAr,
        nameEn: matched.nameEn,
        taglineAr: matched.taglineAr,
        taglineEn: matched.taglineEn,
        cityAr: matched.cityAr,
        cityEn: matched.cityEn,
        currency: matched.currency,
        primaryColor: matched.primaryColor,
        accentColor: matched.accentColor,
        logoUrl: matched.logoUrl,
        contactPhone: matched.contactPhone,
        contactEmail: matched.contactEmail,
        customization: {
          ...baseHotel.customization,
          heroVideoUrl: matched.heroVideoUrl ?? baseHotel.customization.heroVideoUrl,
          heroVideoEnabled: matched.heroVideoEnabled,
        },
      };
    }
  }

  return NextResponse.json(
    {
      ok: true,
      generatedAt: new Date().toISOString(),
      hotel: resolvedHotel,
      flags,
      themeTokens: {
        "--brand-primary": resolvedHotel.primaryColor,
        "--brand-accent": resolvedHotel.accentColor,
        "--brand-primary-fg": computeContrastForeground(resolvedHotel.primaryColor),
        "--brand-radius": resolveButtonRadiusCss(
          resolvedHotel.customization.buttonRadius
        ),
        animationStyle: resolvedHotel.customization.animationStyle,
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
