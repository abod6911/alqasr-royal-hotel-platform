import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  getClientIp,
  requireRole,
  withApiErrorHandling,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "reception_requests",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const [orders, housekeepingRequests] = await Promise.all([
    prisma.roomServiceOrder.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      include: {
        room: { select: { id: true, roomNumber: true, floor: true } },
        staySession: {
          select: {
            booking: { select: { guestFullName: true, bookingRef: true } },
          },
        },
        handledByUser: { select: { fullName: true } },
        items: true,
      },
    }),
    prisma.housekeepingRequest.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      include: {
        room: { select: { id: true, roomNumber: true, floor: true } },
        staySession: {
          select: {
            booking: { select: { guestFullName: true, bookingRef: true } },
          },
        },
        handledByUser: { select: { fullName: true } },
      },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    orders: orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      roomNumber: o.room.roomNumber,
      floor: o.room.floor,
      guestFullName: o.staySession.booking.guestFullName,
      bookingRef: o.staySession.booking.bookingRef,
      status: o.status,
      notes: o.notes,
      totalAmount: o.totalAmount.toString(),
      handledBy: o.handledByUser?.fullName ?? null,
      createdAt: o.createdAt.toISOString(),
      items: o.items.map((item) => ({
        id: item.id,
        itemNameAr: item.itemNameAr,
        itemNameEn: item.itemNameEn,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        lineTotal: item.lineTotal.toString(),
      })),
    })),
    housekeepingRequests: housekeepingRequests.map((r) => ({
      id: r.id,
      roomNumber: r.room.roomNumber,
      floor: r.room.floor,
      guestFullName: r.staySession.booking.guestFullName,
      bookingRef: r.staySession.booking.bookingRef,
      requestType: r.requestType,
      status: r.status,
      notes: r.notes,
      handledBy: r.handledByUser?.fullName ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
  });
});
