import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  ConflictError,
  ValidationError,
  getClientIp,
  requireRole,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const categorySchema = z.object({
  slug: z.string().trim().min(2).max(64).regex(/^[a-z0-9-]+$/),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  descriptionAr: z.string().trim().max(300).optional().nullable(),
  descriptionEn: z.string().trim().max(300).optional().nullable(),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "room_service_categories",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const categories = await prisma.roomServiceCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      items: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  return NextResponse.json({
    ok: true,
    categories: categories.map((c) => ({
      ...c,
      items: c.items.map((i) => ({
        ...i,
        price: Number(i.price),
      })),
    })),
  });
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "room_service_categories",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid category payload", parsed.error.flatten());
  }

  const existing = await prisma.roomServiceCategory.findUnique({
    where: { slug: parsed.data.slug },
  });
  if (existing) {
    throw new ConflictError(`Category slug '${parsed.data.slug}' already exists`);
  }

  const created = await prisma.$transaction(async (tx) => {
    const cat = await tx.roomServiceCategory.create({
      data: {
        slug: parsed.data.slug,
        nameAr: sanitizePlainText(parsed.data.nameAr, 120),
        nameEn: sanitizePlainText(parsed.data.nameEn, 120),
        descriptionAr: parsed.data.descriptionAr
          ? sanitizePlainText(parsed.data.descriptionAr, 300)
          : null,
        descriptionEn: parsed.data.descriptionEn
          ? sanitizePlainText(parsed.data.descriptionEn, 300)
          : null,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.MENU_CATEGORY_UPDATED,
      targetEntity: "room_service_categories",
      targetId: cat.id,
      metadata: { action: "CREATED", slug: cat.slug },
      ipAddress,
    });

    return cat;
  });

  return NextResponse.json({ ok: true, category: created }, { status: 201 });
});
