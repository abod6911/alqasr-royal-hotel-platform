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

const patchItemSchema = z.object({
  categoryId: z.string().uuid().optional(),
  nameAr: z.string().trim().min(2).max(120).optional(),
  nameEn: z.string().trim().min(2).max(120).optional(),
  descriptionAr: z.string().trim().max(400).optional().nullable(),
  descriptionEn: z.string().trim().max(400).optional().nullable(),
  price: z.number().nonnegative().max(100_000).optional(),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || v.startsWith("https://") || v.startsWith("/"), {
      message: "Image URL must start with https:// or /",
    })
    .optional()
    .nullable(),
  isAvailable: z.boolean().optional(),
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
      targetEntity: "room_service_items",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const body = await req.json().catch(() => null);
    const parsed = patchItemSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid menu item update", parsed.error.flatten());
    }

    const existing = await prisma.roomServiceItem.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Menu item not found");

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.roomServiceItem.update({
        where: { id },
        data: {
          ...(parsed.data.categoryId ? { categoryId: parsed.data.categoryId } : {}),
          ...(parsed.data.nameAr
            ? { nameAr: sanitizePlainText(parsed.data.nameAr, 120) }
            : {}),
          ...(parsed.data.nameEn
            ? { nameEn: sanitizePlainText(parsed.data.nameEn, 120) }
            : {}),
          ...(parsed.data.descriptionAr !== undefined
            ? {
                descriptionAr: parsed.data.descriptionAr
                  ? sanitizePlainText(parsed.data.descriptionAr, 400)
                  : null,
              }
            : {}),
          ...(parsed.data.descriptionEn !== undefined
            ? {
                descriptionEn: parsed.data.descriptionEn
                  ? sanitizePlainText(parsed.data.descriptionEn, 400)
                  : null,
              }
            : {}),
          ...(parsed.data.price !== undefined
            ? { price: new Prisma.Decimal(parsed.data.price.toFixed(2)) }
            : {}),
          ...(parsed.data.imageUrl !== undefined
            ? { imageUrl: parsed.data.imageUrl ? parsed.data.imageUrl.trim() : null }
            : {}),
          ...(parsed.data.isAvailable !== undefined
            ? { isAvailable: parsed.data.isAvailable }
            : {}),
          ...(parsed.data.sortOrder !== undefined
            ? { sortOrder: parsed.data.sortOrder }
            : {}),
        },
      });

      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.MENU_ITEM_UPDATED,
        targetEntity: "room_service_items",
        targetId: item.id,
        metadata: {
          action: "UPDATED",
          previousPrice: existing.price.toString(),
          newPrice: item.price.toString(),
          isAvailable: item.isAvailable,
        },
        ipAddress,
      });

      return item;
    });

    return NextResponse.json({
      ok: true,
      item: { ...updated, price: Number(updated.price) },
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
      targetEntity: "room_service_items",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const existing = await prisma.roomServiceItem.findUnique({
      where: { id },
      include: { _count: { select: { orderItems: true } } },
    });
    if (!existing) throw new NotFoundError("Menu item not found");
    if (existing._count.orderItems > 0) {
      throw new ConflictError(
        "Item appears in historical orders; mark it unavailable instead."
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.roomServiceItem.delete({ where: { id } });
      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.MENU_ITEM_UPDATED,
        targetEntity: "room_service_items",
        targetId: id,
        metadata: { action: "DELETED", nameEn: existing.nameEn },
        ipAddress,
      });
    });

    return NextResponse.json({ ok: true });
  }
);
