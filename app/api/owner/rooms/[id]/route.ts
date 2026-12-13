import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  ConflictError,
  NotFoundError,
  ValidationError,
  getClientIp,
  requireRole,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

const patchRoomSchema = z.object({
  roomTypeId: z.string().uuid().optional(),
  floor: z.number().int().min(-2).max(100).optional(),
  status: z.enum(["AVAILABLE", "MAINTENANCE", "BLOCKED"]).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
      targetEntity: "rooms",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const body = await req.json().catch(() => null);
    const parsed = patchRoomSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid room update payload", parsed.error.flatten());
    }

    const existing = await prisma.room.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Physical room not found");
    }
    if (existing.status === "OCCUPIED" && parsed.data.status) {
      throw new ConflictError(
        `Room #${existing.roomNumber} is currently OCCUPIED and cannot be blocked/modified until checkout.`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const room = await tx.room.update({
        where: { id },
        data: {
          ...(parsed.data.roomTypeId
            ? { roomTypeId: parsed.data.roomTypeId }
            : {}),
          ...(parsed.data.floor !== undefined ? { floor: parsed.data.floor } : {}),
          ...(parsed.data.status ? { status: parsed.data.status } : {}),
          ...(parsed.data.notes !== undefined
            ? {
                notes: parsed.data.notes
                  ? sanitizePlainText(parsed.data.notes, 300)
                  : null,
              }
            : {}),
        },
        include: {
          roomType: {
            select: { id: true, nameAr: true, nameEn: true, slug: true },
          },
        },
      });

      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.ROOM_STATUS_UPDATED,
        targetEntity: "rooms",
        targetId: room.id,
        metadata: {
          roomNumber: room.roomNumber,
          previousStatus: existing.status,
          newStatus: room.status,
        },
        ipAddress,
      });

      return room;
    });

    return NextResponse.json({ ok: true, room: updated });
  }
);

export const DELETE = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
      targetEntity: "rooms",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const existing = await prisma.room.findUnique({
      where: { id },
      include: {
        _count: {
          select: { assignedBookings: true, staySessions: true },
        },
      },
    });
    if (!existing) {
      throw new NotFoundError("Physical room not found");
    }
    if (
      existing.status === "OCCUPIED" ||
      existing._count.assignedBookings > 0 ||
      existing._count.staySessions > 0
    ) {
      throw new ConflictError(
        `Room #${existing.roomNumber} has historical or active stays; set status to BLOCKED instead.`
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.room.delete({ where: { id } });
      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.ROOM_DELETED,
        targetEntity: "rooms",
        targetId: id,
        metadata: { roomNumber: existing.roomNumber },
        ipAddress,
      });
    });

    return NextResponse.json({ ok: true });
  }
);
