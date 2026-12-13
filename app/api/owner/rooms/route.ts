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
  sanitizeRoomNumber,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const createRoomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(16),
  roomTypeId: z.string().uuid(),
  floor: z.number().int().min(-2).max(100),
  status: z.enum(["AVAILABLE", "MAINTENANCE", "BLOCKED"]).default("AVAILABLE"),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "rooms",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const rooms = await prisma.room.findMany({
    orderBy: [{ floor: "asc" }, { roomNumber: "asc" }],
    include: {
      roomType: {
        select: { id: true, nameAr: true, nameEn: true, slug: true },
      },
    },
  });

  return NextResponse.json({ ok: true, rooms });
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "rooms",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid physical room payload", parsed.error.flatten());
  }

  const roomNumber = sanitizeRoomNumber(parsed.data.roomNumber);
  if (!roomNumber) {
    throw new ValidationError("Valid room number is required");
  }

  const [existingRoom, roomType] = await Promise.all([
    prisma.room.findUnique({ where: { roomNumber } }),
    prisma.roomType.findUnique({ where: { id: parsed.data.roomTypeId } }),
  ]);

  if (existingRoom) {
    throw new ConflictError(`Room #${roomNumber} already exists`);
  }
  if (!roomType) {
    throw new NotFoundError("Selected room type not found");
  }

  const created = await prisma.$transaction(async (tx) => {
    const room = await tx.room.create({
      data: {
        roomNumber,
        roomTypeId: roomType.id,
        floor: parsed.data.floor,
        status: parsed.data.status,
        notes: parsed.data.notes
          ? sanitizePlainText(parsed.data.notes, 300)
          : null,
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
      actionType: AUDIT_ACTIONS.ROOM_CREATED,
      targetEntity: "rooms",
      targetId: room.id,
      metadata: {
        roomNumber: room.roomNumber,
        roomTypeId: room.roomTypeId,
        status: room.status,
      },
      ipAddress,
    });

    return room;
  });

  return NextResponse.json({ ok: true, room: created }, { status: 201 });
});
