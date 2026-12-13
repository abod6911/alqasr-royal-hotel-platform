import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import {
  NotFoundError,
  ValidationError,
  getClientIp,
  requireRole,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

const patchRoomSchema = z.object({
  clearCleaningNote: z.boolean().optional(),
  status: z.enum(["AVAILABLE", "MAINTENANCE"]).optional(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ roomId: string }> }
  ) => {
    const { roomId } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(
      ["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"],
      {
        targetEntity: "rooms",
        targetId: roomId,
        ipAddress,
        userAgent: req.headers.get("user-agent"),
      }
    );

    const body = await req.json().catch(() => null);
    const parsed = patchRoomSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid room update payload");
    }

    const existing = await prisma.room.findUnique({ where: { id: roomId } });
    if (!existing) {
      throw new NotFoundError("Room not found");
    }

    const updated = await prisma.room.update({
      where: { id: roomId },
      data: {
        ...(parsed.data.clearCleaningNote ? { notes: null } : {}),
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
      },
    });

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: "ROOM_STATUS_UPDATED",
      targetEntity: "rooms",
      targetId: updated.id,
      metadata: {
        roomNumber: updated.roomNumber,
        status: updated.status,
        notes: updated.notes,
      },
      ipAddress,
    });

    emitRealtimeEvent("reception:bookings", {
      type: "BOOKINGS_CHANGED",
      roomNumber: updated.roomNumber,
    });

    return NextResponse.json({
      ok: true,
      room: {
        id: updated.id,
        roomNumber: updated.roomNumber,
        status: updated.status,
        notes: updated.notes,
      },
    });
  }
);
