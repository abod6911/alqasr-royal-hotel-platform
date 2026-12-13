import { NextResponse } from "next/server";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import { withApiErrorHandling } from "@/lib/security";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(async () => {
  const flags = await getAllFeatureFlags();
  return NextResponse.json({
    ok: true,
    flags,
  });
});
