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

const patchCategorySchema = z.object({
  nameAr: z.string().trim().min(2).max(120).optional(),
  nameEn: z.string().trim().min(2).max(120).optional(),
  descriptionAr: z.string().trim().max(300).optional().nullable(),
  descriptionEn: z.string().trim().max(300).optional().nullable(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
      targetEntity: "room_service_categories",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const body = await req.json().catch(() => null);
    const parsed = patchCategorySchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid category update", parsed.error.flatten());
    }

    const existing = await prisma.roomServiceCategory.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Category not found");

    const updated = await prisma.$transaction(async (tx) => {
      const cat = await tx.roomServiceCategory.update({
        where: { id },
        data: {
          ...(parsed.data.nameAr
            ? { nameAr: sanitizePlainText(parsed.data.nameAr, 120) }
            : {}),
          ...(parsed.data.nameEn
            ? { nameEn: sanitizePlainText(parsed.data.nameEn, 120) }
            : {}),
          ...(parsed.data.descriptionAr !== undefined
            ? {
                descriptionAr: parsed.data.descriptionAr
                  ? sanitizePlainText(parsed.data.descriptionAr, 300)
                  : null,
              }
            : {}),
          ...(parsed.data.descriptionEn !== undefined
            ? {
                descriptionEn: parsed.data.descriptionEn
                  ? sanitizePlainText(parsed.data.descriptionEn, 300)
                  : null,
              }
            : {}),
          ...(parsed.data.sortOrder !== undefined
            ? { sortOrder: parsed.data.sortOrder }
            : {}),
          ...(parsed.data.isActive !== undefined
            ? { isActive: parsed.data.isActive }
            : {}),
        },
      });

      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.MENU_CATEGORY_UPDATED,
        targetEntity: "room_service_categories",
        targetId: cat.id,
        metadata: { action: "UPDATED", isActive: cat.isActive },
        ipAddress,
      });

      return cat;
    });

    return NextResponse.json({ ok: true, category: updated });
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
      targetEntity: "room_service_categories",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const existing = await prisma.roomServiceCategory.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } },
    });
    if (!existing) throw new NotFoundError("Category not found");
    if (existing._count.items > 0) {
      throw new ConflictError(
        "Category still has menu items; deactivate or remove items first."
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.roomServiceCategory.delete({ where: { id } });
      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.MENU_CATEGORY_UPDATED,
        targetEntity: "room_service_categories",
        targetId: id,
        metadata: { action: "DELETED", slug: existing.slug },
        ipAddress,
      });
    });

    return NextResponse.json({ ok: true });
  }
);
