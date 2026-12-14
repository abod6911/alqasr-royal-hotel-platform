import { NextResponse } from "next/server";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import { getPublicHotelSettings } from "@/lib/public/catalog";
import { withApiErrorHandling } from "@/lib/security";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(async () => {
  const [hotel, flags] = await Promise.all([
    getPublicHotelSettings(),
    getAllFeatureFlags(),
  ]);

  return NextResponse.json(
    {
      ok: true,
      hotel,
      flags,
      timestamp: Date.now(),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
});
