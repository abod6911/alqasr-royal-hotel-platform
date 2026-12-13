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

const patchStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(32).optional().nullable(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
  role: z.string().optional(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
      targetEntity: "staff_users",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const body = await req.json().catch(() => null);
    const parsed = patchStaffSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid staff update payload", parsed.error.flatten());
    }

    if (parsed.data.role && parsed.data.role !== "RECEPTIONIST") {
      await writeAuditLog({
        actorUserId: actor.id,
        actorRole: actor.role,
        actionType: AUDIT_ACTIONS.RBAC_ACCESS_DENIED,
        targetEntity: "users",
        targetId: id,
        metadata: {
          attemptedRole: parsed.data.role,
          reason: "PRIVILEGE_ESCALATION_BLOCKED",
        },
        ipAddress,
      });
      throw new ForbiddenError("Role escalation is not permitted");
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Staff account not found");
    }
    if (existing.role !== "RECEPTIONIST") {
      throw new ForbiddenError(
        "Only RECEPTIONIST accounts may be modified from the Hotel Owner portal"
      );
    }

    const passwordHash = parsed.data.newPassword
      ? await hashPassword(parsed.data.newPassword)
      : undefined;
    const shouldRevoke =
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
          ...(shouldRevoke ? { sessionVersion: { increment: 1 } } : {}),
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
        ? AUDIT_ACTIONS.STAFF_PASSWORD_RESET
        : parsed.data.isActive === false
          ? AUDIT_ACTIONS.STAFF_USER_DEACTIVATED
          : AUDIT_ACTIONS.STAFF_USER_UPDATED;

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
      staff: {
        ...updated,
        lastLoginAt: updated.lastLoginAt?.toISOString() ?? null,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  }
);
