import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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

const roomTypePatchSchema = z.object({
  nameAr: z.string().trim().min(2).max(120).optional(),
  nameEn: z.string().trim().min(2).max(120).optional(),
  descriptionAr: z.string().trim().min(4).max(1000).optional(),
  descriptionEn: z.string().trim().min(4).max(1000).optional(),
  basePrice: z.number().nonnegative().max(1_000_000).optional(),
  maxAdults: z.number().int().min(1).max(12).optional(),
  maxChildren: z.number().int().min(0).max(12).optional(),
  sizeSqm: z.number().int().min(10).max(2000).optional(),
  bedType: z.string().trim().min(2).max(80).optional(),
  viewType: z.string().trim().min(2).max(80).optional(),
  amenities: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  images: z
    .array(
      z
        .string()
        .trim()
        .max(500)
        .refine((v) => v.startsWith("https://") || v.startsWith("/"), {
          message: "Image URL must start with https:// or /",
        })
    )
    .max(12)
    .optional(),
  cancellationPolicyAr: z.string().trim().min(4).max(500).optional(),
  cancellationPolicyEn: z.string().trim().min(4).max(500).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
      targetEntity: "room_types",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const body = await req.json().catch(() => null);
    const parsed = roomTypePatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid room type update", parsed.error.flatten());
    }

    const existing = await prisma.roomType.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Room type not found");
    }

    const input = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.roomType.update({
        where: { id },
        data: {
          ...(input.nameAr ? { nameAr: sanitizePlainText(input.nameAr, 120) } : {}),
          ...(input.nameEn ? { nameEn: sanitizePlainText(input.nameEn, 120) } : {}),
          ...(input.descriptionAr
            ? { descriptionAr: sanitizePlainText(input.descriptionAr, 1000) }
            : {}),
          ...(input.descriptionEn
            ? { descriptionEn: sanitizePlainText(input.descriptionEn, 1000) }
            : {}),
          ...(input.basePrice !== undefined
            ? { basePrice: new Prisma.Decimal(input.basePrice.toFixed(2)) }
            : {}),
          ...(input.maxAdults !== undefined ? { maxAdults: input.maxAdults } : {}),
          ...(input.maxChildren !== undefined
            ? { maxChildren: input.maxChildren }
            : {}),
          ...(input.sizeSqm !== undefined ? { sizeSqm: input.sizeSqm } : {}),
          ...(input.bedType ? { bedType: sanitizePlainText(input.bedType, 80) } : {}),
          ...(input.viewType ? { viewType: sanitizePlainText(input.viewType, 80) } : {}),
          ...(input.amenities
            ? { amenities: input.amenities.map((a) => sanitizePlainText(a, 64)) }
            : {}),
          ...(input.images ? { images: input.images } : {}),
          ...(input.cancellationPolicyAr
            ? { cancellationPolicyAr: sanitizePlainText(input.cancellationPolicyAr, 500) }
            : {}),
          ...(input.cancellationPolicyEn
            ? { cancellationPolicyEn: sanitizePlainText(input.cancellationPolicyEn, 500) }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
      });

      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.ROOM_TYPE_UPDATED,
        targetEntity: "room_types",
        targetId: saved.id,
        metadata: {
          slug: saved.slug,
          previousBasePrice: existing.basePrice.toString(),
          newBasePrice: saved.basePrice.toString(),
          isActive: saved.isActive,
        },
        ipAddress,
      });

      return saved;
    });

    return NextResponse.json({
      ok: true,
      roomType: {
        ...updated,
        basePrice: Number(updated.basePrice),
      },
    });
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
      targetEntity: "room_types",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const existing = await prisma.roomType.findUnique({
      where: { id },
      include: { _count: { select: { rooms: true, bookings: true } } },
    });
    if (!existing) {
      throw new NotFoundError("Room type not found");
    }
    if (existing._count.rooms > 0 || existing._count.bookings > 0) {
      throw new ConflictError(
        "Cannot delete room type with existing physical rooms or bookings; deactivate it instead."
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.roomType.delete({ where: { id } });
      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.ROOM_TYPE_DELETED,
        targetEntity: "room_types",
        targetId: id,
        metadata: { slug: existing.slug },
        ipAddress,
      });
    });

    return NextResponse.json({ ok: true });
  }
);
