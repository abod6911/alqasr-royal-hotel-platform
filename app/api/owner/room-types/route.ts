import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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

const roomTypeCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  descriptionAr: z.string().trim().min(4).max(1000),
  descriptionEn: z.string().trim().min(4).max(1000),
  basePrice: z.number().nonnegative().max(1_000_000),
  maxAdults: z.number().int().min(1).max(12),
  maxChildren: z.number().int().min(0).max(12).default(0),
  sizeSqm: z.number().int().min(10).max(2000),
  bedType: z.string().trim().min(2).max(80),
  viewType: z.string().trim().min(2).max(80),
  amenities: z.array(z.string().trim().min(1).max(64)).max(20).default([]),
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
    .default([]),
  cancellationPolicyAr: z.string().trim().min(4).max(500),
  cancellationPolicyEn: z.string().trim().min(4).max(500),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "room_types",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const roomTypes = await prisma.roomType.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      _count: {
        select: { rooms: true, bookings: true },
      },
    },
  });

  return NextResponse.json({
    ok: true,
    roomTypes: roomTypes.map((rt) => ({
      ...rt,
      basePrice: Number(rt.basePrice),
    })),
  });
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "room_types",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = roomTypeCreateSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid room type payload", parsed.error.flatten());
  }

  const input = parsed.data;
  const existing = await prisma.roomType.findUnique({
    where: { slug: input.slug },
  });
  if (existing) {
    throw new ConflictError(`Room type slug '${input.slug}' already exists`);
  }

  const created = await prisma.$transaction(async (tx) => {
    const rt = await tx.roomType.create({
      data: {
        slug: input.slug,
        nameAr: sanitizePlainText(input.nameAr, 120),
        nameEn: sanitizePlainText(input.nameEn, 120),
        descriptionAr: sanitizePlainText(input.descriptionAr, 1000),
        descriptionEn: sanitizePlainText(input.descriptionEn, 1000),
        basePrice: new Prisma.Decimal(input.basePrice.toFixed(2)),
        maxAdults: input.maxAdults,
        maxChildren: input.maxChildren,
        sizeSqm: input.sizeSqm,
        bedType: sanitizePlainText(input.bedType, 80),
        viewType: sanitizePlainText(input.viewType, 80),
        amenities: input.amenities.map((a) => sanitizePlainText(a, 64)),
        images: input.images,
        cancellationPolicyAr: sanitizePlainText(input.cancellationPolicyAr, 500),
        cancellationPolicyEn: sanitizePlainText(input.cancellationPolicyEn, 500),
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.ROOM_TYPE_CREATED,
      targetEntity: "room_types",
      targetId: rt.id,
      metadata: {
        slug: rt.slug,
        basePrice: rt.basePrice.toString(),
      },
      ipAddress,
    });

    return rt;
  });

  return NextResponse.json(
    {
      ok: true,
      roomType: {
        ...created,
        basePrice: Number(created.basePrice),
      },
    },
    { status: 201 }
  );
});
