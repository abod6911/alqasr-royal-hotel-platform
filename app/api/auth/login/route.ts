import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  AUDIT_ACTIONS,
  AuthError,
  ValidationError,
  enforceRateLimit,
  getClientIp,
  getPermissionsForRole,
  loginRateLimiter,
  sanitizeEmail,
  setStaffSessionCookie,
  verifyPassword,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(128),
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const userAgent = req.headers.get("user-agent");

  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Valid email and password are required");
  }

  const email = sanitizeEmail(parsed.data.email);
  await enforceRateLimit(
    loginRateLimiter,
    `${ipAddress}:${email}`,
    "Too many login attempts. Please wait 60 seconds and try again."
  );

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user || !user.isActive) {
    await writeAuditLog({
      actorRole: "ANONYMOUS",
      actionType: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
      targetEntity: "users",
      targetId: email,
      metadata: { reason: user ? "ACCOUNT_DISABLED" : "USER_NOT_FOUND" },
      ipAddress,
      userAgent,
    });
    throw new AuthError("Invalid email or password");
  }

  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user.passwordHash
  );
  if (!passwordMatches) {
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      actionType: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
      targetEntity: "users",
      targetId: user.id,
      metadata: { reason: "INVALID_PASSWORD" },
      ipAddress,
      userAgent,
    });
    throw new AuthError("Invalid email or password");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await setStaffSessionCookie({
    sub: user.id,
    role: user.role,
    email: user.email,
    fullName: user.fullName,
    sv: user.sessionVersion,
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    actionType: AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS,
    targetEntity: "users",
    targetId: user.id,
    metadata: { email: user.email },
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      permissions: getPermissionsForRole(user.role),
    },
  });
});
