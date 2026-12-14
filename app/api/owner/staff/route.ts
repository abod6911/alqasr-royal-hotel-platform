import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  ConflictError,
  ForbiddenError,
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

const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(32).optional().nullable(),
  password: z.string().min(8).max(128),
  role: z.string().optional(),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "staff_users",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const staff = await prisma.user.findMany({
    where: { role: "RECEPTIONIST" },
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
    staff: staff.map((s) => ({
      ...s,
      lastLoginAt: s.lastLoginAt?.toISOString() ?? null,
      createdAt: s.createdAt.toISOString(),
    })),
  });
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "staff_users",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid receptionist payload", parsed.error.flatten());
  }

  // Strict anti-privilege-escalation guard: Hotel Owner may ONLY create RECEPTIONIST
  if (parsed.data.role && parsed.data.role !== "RECEPTIONIST") {
    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.RBAC_ACCESS_DENIED,
      targetEntity: "users",
      metadata: {
        attemptedRole: parsed.data.role,
        reason: "PRIVILEGE_ESCALATION_BLOCKED",
      },
      ipAddress,
    });
    throw new ForbiddenError(
      "Hotel Owner portal may only create RECEPTIONIST accounts"
    );
  }

  const email = sanitizeEmail(parsed.data.email);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName: sanitizePlainText(parsed.data.fullName, 120),
        email,
        phone: parsed.data.phone ? sanitizePhone(parsed.data.phone) : null,
        passwordHash,
        role: "RECEPTIONIST",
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
      actionType: AUDIT_ACTIONS.STAFF_USER_CREATED,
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
      staff: {
        ...created,
        lastLoginAt: null,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
});
