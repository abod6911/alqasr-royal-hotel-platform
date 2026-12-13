import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  ValidationError,
  getClientIp,
  requireRole,
  withApiErrorHandling,
} from "@/lib/security";

export const dynamic = "force-dynamic";

function resolveDateRange(url: URL): {
  range: string;
  startDate: Date;
  endDate: Date;
} {
  const range = url.searchParams.get("range") ?? "30d";
  const now = new Date();
  const todayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000 - 1);

  if (range === "today") {
    return { range, startDate: todayStart, endDate: todayEnd };
  }
  if (range === "7d") {
    const start = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { range, startDate: start, endDate: todayEnd };
  }
  if (range === "custom") {
    const fromStr = url.searchParams.get("from");
    const toStr = url.searchParams.get("to");
    if (
      !fromStr ||
      !toStr ||
      !/^\d{4}-\d{2}-\d{2}$/.test(fromStr) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(toStr)
    ) {
      throw new ValidationError("Custom range requires valid from & to YYYY-MM-DD dates");
    }
    const startDate = new Date(`${fromStr}T00:00:00.000Z`);
    const endDate = new Date(`${toStr}T23:59:59.999Z`);
    if (endDate < startDate) {
      throw new ValidationError("End date must be on or after start date");
    }
    return { range, startDate, endDate };
  }

  // Default: 30d
  const start = new Date(todayStart.getTime() - 29 * 24 * 60 * 60 * 1000);
  return { range: "30d", startDate: start, endDate: todayEnd };
}

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "owner_analytics",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const url = new URL(req.url);
  const { range, startDate, endDate } = resolveDateRange(url);

  const [settings, rooms, roomTypes, bookingsInWindow, ordersInWindow] =
    await Promise.all([
      prisma.hotelSettings.findUnique({
        where: { id: "default" },
        select: { currency: true },
      }),
      prisma.room.findMany({
        select: { id: true, status: true },
      }),
      prisma.roomType.findMany({
        orderBy: { sortOrder: "asc" },
        select: { id: true, nameAr: true, nameEn: true },
      }),
      prisma.booking.findMany({
        where: {
          createdAt: { gte: startDate, lte: endDate },
          bookingStatus: { not: "CANCELLED" },
        },
        select: {
          id: true,
          roomTypeId: true,
          totalAmount: true,
          paymentStatus: true,
          bookingStatus: true,
          createdAt: true,
        },
      }),
      prisma.roomServiceOrder.findMany({
        where: {
          createdAt: { gte: startDate, lte: endDate },
          status: { not: "CANCELLED" },
        },
        select: {
          id: true,
          totalAmount: true,
          status: true,
        },
      }),
    ]);

  const currency = settings?.currency ?? "SAR";
  const occupiedRooms = rooms.filter((r) => r.status === "OCCUPIED").length;
  const bookableRooms = rooms.filter(
    (r) => r.status !== "MAINTENANCE" && r.status !== "BLOCKED"
  ).length;
  const occupancyRate =
    bookableRooms > 0 ? Math.round((occupiedRooms / bookableRooms) * 100) : 0;

  let onlinePaid = 0;
  let receptionPaid = 0;
  let pendingUnpaid = 0;

  const dailyBuckets = new Map<string, number>();
  const typeBuckets = new Map<
    string,
    { bookingsCount: number; revenue: number }
  >();

  for (const b of bookingsInWindow) {
    const amt = Number(b.totalAmount);
    if (b.paymentStatus === "PAID_ONLINE") onlinePaid += amt;
    else if (b.paymentStatus === "PAID_AT_RECEPTION") receptionPaid += amt;
    else if (b.paymentStatus === "UNPAID") pendingUnpaid += amt;

    const dayKey = b.createdAt.toISOString().slice(0, 10);
    dailyBuckets.set(dayKey, (dailyBuckets.get(dayKey) ?? 0) + amt);

    const prevType = typeBuckets.get(b.roomTypeId) ?? {
      bookingsCount: 0,
      revenue: 0,
    };
    typeBuckets.set(b.roomTypeId, {
      bookingsCount: prevType.bookingsCount + 1,
      revenue: prevType.revenue + amt,
    });
  }

  const roomServiceRevenue = ordersInWindow.reduce(
    (sum, o) => sum + Number(o.totalAmount),
    0
  );
  const completedOrders = ordersInWindow.filter(
    (o) => o.status === "COMPLETED"
  ).length;

  const dailyTrend: Array<{ date: string; revenue: number }> = [];
  const cursor = new Date(
    Date.UTC(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth(),
      startDate.getUTCDate()
    )
  );
  const endDay = new Date(
    Date.UTC(
      endDate.getUTCFullYear(),
      endDate.getUTCMonth(),
      endDate.getUTCDate()
    )
  );
  let safetyCounter = 0;
  while (cursor <= endDay && safetyCounter < 90) {
    const key = cursor.toISOString().slice(0, 10);
    dailyTrend.push({
      date: key,
      revenue: Math.round((dailyBuckets.get(key) ?? 0) * 100) / 100,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safetyCounter += 1;
  }

  const topRoomTypes = roomTypes
    .map((rt) => {
      const stats = typeBuckets.get(rt.id) ?? { bookingsCount: 0, revenue: 0 };
      return {
        roomTypeId: rt.id,
        nameAr: rt.nameAr,
        nameEn: rt.nameEn,
        bookingsCount: stats.bookingsCount,
        revenue: Math.round(stats.revenue * 100) / 100,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.bookingsCount - a.bookingsCount);

  return NextResponse.json({
    ok: true,
    range,
    currency,
    startDate: startDate.toISOString().slice(0, 10),
    endDate: endDate.toISOString().slice(0, 10),
    occupancy: {
      occupiedRooms,
      bookableRooms,
      totalRooms: rooms.length,
      occupancyRate,
    },
    revenue: {
      onlinePaid: Math.round(onlinePaid * 100) / 100,
      receptionPaid: Math.round(receptionPaid * 100) / 100,
      pendingUnpaid: Math.round(pendingUnpaid * 100) / 100,
      totalCollected: Math.round((onlinePaid + receptionPaid) * 100) / 100,
    },
    roomService: {
      totalRevenue: Math.round(roomServiceRevenue * 100) / 100,
      orderCount: ordersInWindow.length,
      completedCount: completedOrders,
    },
    dailyTrend,
    topRoomTypes,
  });
});
