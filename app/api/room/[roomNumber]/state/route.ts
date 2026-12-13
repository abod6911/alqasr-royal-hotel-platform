import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import {
  requireActiveStaySession,
  withApiErrorHandling,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async (
    _req: Request,
    context: { params: Promise<{ roomNumber: string }> }
  ) => {
    const { roomNumber } = await context.params;
    const stayContext = await requireActiveStaySession(roomNumber);

    const [flags, hotel, booking, orders, housekeepingRequests] =
      await Promise.all([
        getAllFeatureFlags(),
        prisma.hotelSettings.findUnique({
          where: { id: "default" },
          select: {
            nameAr: true,
            nameEn: true,
            currency: true,
            contactPhone: true,
            checkInTime: true,
            checkOutTime: true,
            directoryInfo: true,
          },
        }),
        prisma.booking.findUnique({
          where: { id: stayContext.bookingId },
          select: {
            checkOutDate: true,
            roomType: { select: { nameAr: true, nameEn: true } },
          },
        }),
        prisma.roomServiceOrder.findMany({
          where: { staySessionId: stayContext.staySessionId },
          orderBy: { createdAt: "desc" },
          include: { items: true },
        }),
        prisma.housekeepingRequest.findMany({
          where: { staySessionId: stayContext.staySessionId },
          orderBy: { createdAt: "desc" },
        }),
      ]);

    return NextResponse.json({
      ok: true,
      stay: {
        roomNumber: stayContext.roomNumber,
        guestFullName: stayContext.guestFullName,
        bookingRef: stayContext.bookingRef,
        roomTypeNameAr: booking?.roomType.nameAr ?? "",
        roomTypeNameEn: booking?.roomType.nameEn ?? "",
        checkOutDate: booking?.checkOutDate.toISOString().slice(0, 10) ?? "",
        expiresAt: stayContext.expiresAt.toISOString(),
      },
      hotel: {
        nameAr: hotel?.nameAr ?? "فندق القصر الملكي",
        nameEn: hotel?.nameEn ?? "Al-Qasr Royal Hotel",
        currency: hotel?.currency ?? "SAR",
        contactPhone: hotel?.contactPhone ?? "+966115550100",
        checkInTime: hotel?.checkInTime ?? "15:00",
        checkOutTime: hotel?.checkOutTime ?? "12:00",
        directoryInfo:
          (hotel?.directoryInfo as Record<string, string> | null) ?? {},
      },
      flags: {
        enable_in_room_wifi_portal: flags.enable_in_room_wifi_portal,
        enable_room_service: flags.enable_room_service,
        enable_housekeeping_requests: flags.enable_housekeeping_requests,
      },
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        notes: o.notes,
        totalAmount: o.totalAmount.toString(),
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
        requestType: r.requestType,
        status: r.status,
        notes: r.notes,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  }
);
