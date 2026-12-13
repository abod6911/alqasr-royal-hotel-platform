import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  NotFoundError,
  ValidationError,
  getClientIp,
  requireRole,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const createItemSchema = z.object({
  categoryId: z.string().uuid(),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  descriptionAr: z.string().trim().max(400).optional().nullable(),
  descriptionEn: z.string().trim().max(400).optional().nullable(),
  price: z.number().nonnegative().max(100_000),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || v.startsWith("https://") || v.startsWith("/"), {
      message: "Image URL must start with https:// or /",
    })
    .optional()
    .nullable(),
  isAvailable: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "room_service_items",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const items = await prisma.roomServiceItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      category: { select: { id: true, nameAr: true, nameEn: true } },
    },
  });

  return NextResponse.json({
    ok: true,
    items: items.map((i) => ({ ...i, price: Number(i.price) })),
  });
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "room_service_items",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = createItemSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid menu item payload", parsed.error.flatten());
  }

  const category = await prisma.roomServiceCategory.findUnique({
    where: { id: parsed.data.categoryId },
  });
  if (!category) throw new NotFoundError("Menu category not found");

  const created = await prisma.$transaction(async (tx) => {
    const item = await tx.roomServiceItem.create({
      data: {
        categoryId: category.id,
        nameAr: sanitizePlainText(parsed.data.nameAr, 120),
        nameEn: sanitizePlainText(parsed.data.nameEn, 120),
        descriptionAr: parsed.data.descriptionAr
          ? sanitizePlainText(parsed.data.descriptionAr, 400)
          : null,
        descriptionEn: parsed.data.descriptionEn
          ? sanitizePlainText(parsed.data.descriptionEn, 400)
          : null,
        price: new Prisma.Decimal(parsed.data.price.toFixed(2)),
        imageUrl: parsed.data.imageUrl ? parsed.data.imageUrl.trim() : null,
        isAvailable: parsed.data.isAvailable,
        sortOrder: parsed.data.sortOrder,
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
        action: "CREATED",
        nameEn: item.nameEn,
        price: item.price.toString(),
      },
      ipAddress,
    });

    return item;
  });

  return NextResponse.json(
    { ok: true, item: { ...created, price: Number(created.price) } },
    { status: 201 }
  );
});
