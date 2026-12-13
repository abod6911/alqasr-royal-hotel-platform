import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  getClientIp,
  hashPassword,
  requireRole,
  sanitizePhone,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

const patchOwnerSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(32).optional().nullable(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["PLATFORM_OWNER"], {
      targetEntity: "hotel_owners",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const body = await req.json().catch(() => null);
    const parsed = patchOwnerSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid update payload", parsed.error.flatten());
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Hotel owner account not found");
    }
    if (existing.role !== "HOTEL_OWNER") {
      throw new ForbiddenError("Target user is not a HOTEL_OWNER account");
    }

    const passwordHash = parsed.data.newPassword
      ? await hashPassword(parsed.data.newPassword)
      : undefined;

    const shouldRevokeSession =
      parsed.data.isActive === false || Boolean(parsed.data.newPassword);

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.user.update({
        where: { id },
        data: {
          ...(parsed.data.fullName
            ? { fullName: sanitizePlainText(parsed.data.fullName, 120) }
            : {}),
          ...(parsed.data.phone !== undefined
            ? {
                phone: parsed.data.phone
                  ? sanitizePhone(parsed.data.phone)
                  : null,
              }
            : {}),
          ...(parsed.data.isActive !== undefined
            ? { isActive: parsed.data.isActive }
            : {}),
          ...(passwordHash ? { passwordHash } : {}),
          ...(shouldRevokeSession
            ? { sessionVersion: { increment: 1 } }
            : {}),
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

      const actionType = parsed.data.newPassword
        ? AUDIT_ACTIONS.HOTEL_OWNER_PASSWORD_RESET
        : parsed.data.isActive === false
          ? AUDIT_ACTIONS.HOTEL_OWNER_SUSPENDED
          : AUDIT_ACTIONS.HOTEL_OWNER_UPDATED;

      await writeAuditLog({
        tx,
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType,
        targetEntity: "users",
        targetId: saved.id,
        metadata: {
          email: saved.email,
          isActive: saved.isActive,
          passwordReset: Boolean(parsed.data.newPassword),
        },
        ipAddress,
      });

      return saved;
    });

    return NextResponse.json({
      ok: true,
      owner: {
        ...updated,
        lastLoginAt: updated.lastLoginAt?.toISOString() ?? null,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  }
);
