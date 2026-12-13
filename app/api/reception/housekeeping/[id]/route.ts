import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import {
  ValidationError,
  getClientIp,
  requireRole,
  withApiErrorHandling,
} from "@/lib/security";
import { updateHousekeepingRequestStatus } from "@/services/room-service.service";

const patchHkSchema = z.object({
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(
      ["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"],
      {
        targetEntity: "housekeeping_requests",
        targetId: id,
        ipAddress,
        userAgent: req.headers.get("user-agent"),
      }
    );

    const body = await req.json().catch(() => null);
    const parsed = patchHkSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid housekeeping status payload");
    }

    const updated = await updateHousekeepingRequestStatus({
      requestId: id,
      status: parsed.data.status,
      actor,
      ipAddress,
    });

    const room = await prisma.room.findUnique({
      where: { id: updated.roomId },
      select: { roomNumber: true },
    });

    emitRealtimeEvent("reception:requests", {
      type: "HOUSEKEEPING_UPDATED",
      targetId: updated.id,
      roomNumber: room?.roomNumber,
      status: updated.status,
    });
    if (room?.roomNumber) {
      emitRealtimeEvent(`room:${room.roomNumber}`, {
        type: "HOUSEKEEPING_UPDATED",
        targetId: updated.id,
        roomNumber: room.roomNumber,
        status: updated.status,
      });
    }

    return NextResponse.json({
      ok: true,
      request: {
        id: updated.id,
        status: updated.status,
      },
    });
  }
);
