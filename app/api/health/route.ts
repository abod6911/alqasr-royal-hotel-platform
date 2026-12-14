import { NextResponse } from "next/server";
import { isDatabaseConfigured, prisma, shouldUseEdgeStore } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const usingEdge = shouldUseEdgeStore();
  try {
    await prisma.$queryRaw`SELECT 1`;

    const [flagCount, userCount, roomTypeCount, roomCount] = await Promise.all([
      prisma.featureFlag.count(),
      prisma.user.count(),
      prisma.roomType.count(),
      prisma.room.count(),
    ]);

    return NextResponse.json(
      {
        ok: true,
        status: "healthy",
        phase: 4,
        storage: usingEdge ? "cloudflare-kv-edge" : "postgresql",
        database: isDatabaseConfigured() && !usingEdge ? "connected" : "edge-kv-active",
        latencyMs: Date.now() - startedAt,
        counts: {
          featureFlags: flagCount,
          users: userCount,
          roomTypes: roomTypeCount,
          rooms: roomCount,
        },
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[HealthCheck] Database connectivity check failed:", error);
    return NextResponse.json(
      {
        ok: false,
        status: "degraded",
        phase: 1,
        database: "unreachable",
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
