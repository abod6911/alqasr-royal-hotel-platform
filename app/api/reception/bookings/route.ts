import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  getClientIp,
  requireRole,
  sanitizePlainText,
  withApiErrorHandling,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"] as const;

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(ALLOWED_ROLES, {
    targetEntity: "reception_bookings",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const url = new URL(req.url);
  const q = sanitizePlainText(url.searchParams.get("q") ?? "", 80);
  const filter = url.searchParams.get("filter") ?? "ALL";

  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const tomorrowUtc = new Date(todayUtc.getTime() + 24 * 60 * 60 * 1000);

  const whereClauses: Prisma.BookingWhereInput[] = [];

  if (q) {
    whereClauses.push({
      OR: [
        { bookingRef: { contains: q, mode: "insensitive" } },
        { guestFullName: { contains: q, mode: "insensitive" } },
        { guestPhone: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  switch (filter) {
    case "TODAY_ARRIVALS":
      whereClauses.push({
        checkInDate: { gte: todayUtc, lt: tomorrowUtc },
        bookingStatus: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
      });
      break;
    case "UNPAID":
      whereClauses.push({
        paymentStatus: "UNPAID",
        bookingStatus: { not: "CANCELLED" },
      });
      break;
    case "PAID":
      whereClauses.push({
        paymentStatus: { in: ["PAID_ONLINE", "PAID_AT_RECEPTION"] },
      });
      break;
    case "CHECKED_IN":
      whereClauses.push({ bookingStatus: "CHECKED_IN" });
      break;
    default:
      break;
  }

  const [bookings, availableRooms, todayArrivalsCount, unpaidCount, checkedInCount] =
    await Promise.all([
      prisma.booking.findMany({
        where: whereClauses.length > 0 ? { AND: whereClauses } : undefined,
        orderBy: [{ createdAt: "desc" }],
        take: 100,
        include: {
          roomType: {
            select: {
              id: true,
              slug: true,
              nameAr: true,
              nameEn: true,
            },
          },
          assignedRoom: {
            select: {
              id: true,
              roomNumber: true,
              floor: true,
              status: true,
              notes: true,
            },
          },
          processedByUser: {
            select: { id: true, fullName: true },
          },
          staySessions: {
            where: { isActive: true, revokedAt: null },
            select: { id: true, expiresAt: true },
            take: 1,
          },
        },
      }),
      prisma.room.findMany({
        where: { status: "AVAILABLE" },
        orderBy: { roomNumber: "asc" },
        select: {
          id: true,
          roomNumber: true,
          roomTypeId: true,
          floor: true,
          status: true,
          notes: true,
        },
      }),
      prisma.booking.count({
        where: {
          checkInDate: { gte: todayUtc, lt: tomorrowUtc },
          bookingStatus: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
        },
      }),
      prisma.booking.count({
        where: {
          paymentStatus: "UNPAID",
          bookingStatus: { not: "CANCELLED" },
        },
      }),
      prisma.booking.count({
        where: { bookingStatus: "CHECKED_IN" },
      }),
    ]);

  const availableRoomsByType: Record<
    string,
    Array<{ id: string; roomNumber: string; floor: number; notes: string | null }>
  > = {};
  for (const room of availableRooms) {
    if (!availableRoomsByType[room.roomTypeId]) {
      availableRoomsByType[room.roomTypeId] = [];
    }
    availableRoomsByType[room.roomTypeId]!.push({
      id: room.id,
      roomNumber: room.roomNumber,
      floor: room.floor,
      notes: room.notes,
    });
  }

  return NextResponse.json({
    ok: true,
    summary: {
      todayArrivalsCount,
      unpaidCount,
      checkedInCount,
      availableRoomsCount: availableRooms.length,
    },
    availableRoomsByType,
    bookings: bookings.map((b) => ({
      id: b.id,
      bookingRef: b.bookingRef,
      roomTypeId: b.roomTypeId,
      roomType: b.roomType,
      assignedRoom: b.assignedRoom,
      guestFullName: b.guestFullName,
      guestPhone: b.guestPhone,
      guestEmail: b.guestEmail,
      checkInDate: b.checkInDate.toISOString().slice(0, 10),
      checkOutDate: b.checkOutDate.toISOString().slice(0, 10),
      adults: b.adults,
      children: b.children,
      specialRequests: b.specialRequests,
      totalAmount: b.totalAmount.toString(),
      bookingStatus: b.bookingStatus,
      paymentStatus: b.paymentStatus,
      paymentMethod: b.paymentMethod,
      paymentReference: b.paymentReference,
      paidAt: b.paidAt?.toISOString() ?? null,
      processedBy: b.processedByUser?.fullName ?? null,
      hasActiveStaySession: b.staySessions.length > 0,
      createdAt: b.createdAt.toISOString(),
    })),
  });
});
