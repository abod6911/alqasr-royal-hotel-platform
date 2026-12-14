import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  ConflictError,
  ValidationError,
  getClientIp,
  hashPassword,
  requireRole,
  sanitizeEmail,
  sanitizePhone,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const createHotelOwnerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(6).max(32).optional().nullable(),
  password: z.string().min(8).max(128),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["PLATFORM_OWNER"], {
    targetEntity: "hotel_owners",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const owners = await prisma.user.findMany({
    where: { role: "HOTEL_OWNER" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    ok: true,
    owners: owners.map((o) => ({
      ...o,
      lastLoginAt: o.lastLoginAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
    })),
  });
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["PLATFORM_OWNER"], {
    targetEntity: "hotel_owners",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = createHotelOwnerSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(
      "Invalid hotel owner details",
      parsed.error.flatten()
    );
  }

  const email = sanitizeEmail(parsed.data.email);
  const fullName = sanitizePlainText(parsed.data.fullName, 120);
  const phone = parsed.data.phone ? sanitizePhone(parsed.data.phone) : null;
  const passwordHash = await hashPassword(parsed.data.password);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName,
        email,
        phone,
        passwordHash,
        role: "HOTEL_OWNER",
        isActive: true,
        sessionVersion: 1,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.HOTEL_OWNER_CREATED,
      targetEntity: "users",
      targetId: user.id,
      metadata: { email: user.email, role: user.role },
      ipAddress,
    });

    return user;
  });

  return NextResponse.json(
    {
      ok: true,
      owner: {
        ...created,
        lastLoginAt: null,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
});
