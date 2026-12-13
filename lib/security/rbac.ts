import type { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { AUDIT_ACTIONS, writeAuditLog } from "./audit";
import { AppError, AuthError, ForbiddenError, RateLimitError } from "./errors";
import { sanitizeRoomNumber } from "./sanitize";
import {
  getRoomSessionFromCookies,
  getStaffSessionFromCookies,
} from "./session";

export type Permission =
  | "feature_flags:read"
  | "feature_flags:write"
  | "hotel_settings:read"
  | "hotel_settings:write"
  | "users:read"
  | "users:manage"
  | "rooms:read"
  | "rooms:manage_types"
  | "rooms:update_status"
  | "bookings:read"
  | "bookings:create"
  | "bookings:check_in_out"
  | "bookings:cancel"
  | "payments:record_reception"
  | "payments:refund"
  | "stay_sessions:manage"
  | "room_service:read"
  | "room_service:update_status"
  | "room_service:manage_menu"
  | "housekeeping:read"
  | "housekeeping:update_status"
  | "reports:read"
  | "audit_logs:read";

const ALL_PERMISSIONS: readonly Permission[] = [
  "feature_flags:read",
  "feature_flags:write",
  "hotel_settings:read",
  "hotel_settings:write",
  "users:read",
  "users:manage",
  "rooms:read",
  "rooms:manage_types",
  "rooms:update_status",
  "bookings:read",
  "bookings:create",
  "bookings:check_in_out",
  "bookings:cancel",
  "payments:record_reception",
  "payments:refund",
  "stay_sessions:manage",
  "room_service:read",
  "room_service:update_status",
  "room_service:manage_menu",
  "housekeeping:read",
  "housekeeping:update_status",
  "reports:read",
  "audit_logs:read",
];

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  PLATFORM_OWNER: new Set<Permission>(ALL_PERMISSIONS),
  HOTEL_OWNER: new Set<Permission>([
    "feature_flags:read",
    "hotel_settings:read",
    "hotel_settings:write",
    "users:read",
    "users:manage",
    "rooms:read",
    "rooms:manage_types",
    "rooms:update_status",
    "bookings:read",
    "bookings:create",
    "bookings:check_in_out",
    "bookings:cancel",
    "payments:record_reception",
    "payments:refund",
    "stay_sessions:manage",
    "room_service:read",
    "room_service:update_status",
    "room_service:manage_menu",
    "housekeeping:read",
    "housekeeping:update_status",
    "reports:read",
  ]),
  RECEPTIONIST: new Set<Permission>([
    "feature_flags:read",
    "hotel_settings:read",
    "rooms:read",
    "rooms:update_status",
    "bookings:read",
    "bookings:create",
    "bookings:check_in_out",
    "payments:record_reception",
    "stay_sessions:manage",
    "room_service:read",
    "room_service:update_status",
    "housekeeping:read",
    "housekeeping:update_status",
  ]),
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function getPermissionsForRole(role: UserRole): Permission[] {
  return Array.from(ROLE_PERMISSIONS[role] ?? []);
}

export interface AuthenticatedStaffUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  sessionVersion: number;
}

/**
 * Verifies the HTTP-only staff session cookie AND confirms against the live DB
 * that the user is active, role matches, and sessionVersion has not been revoked.
 */
export async function getCurrentStaffUser(): Promise<AuthenticatedStaffUser | null> {
  const claims = await getStaffSessionFromCookies();
  if (!claims) return null;

  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      sessionVersion: true,
    },
  });

  if (!user || !user.isActive) return null;
  if (user.role !== claims.role) return null;
  if (user.sessionVersion !== claims.sv) return null;

  return user;
}

export async function requireAuth(): Promise<AuthenticatedStaffUser> {
  const user = await getCurrentStaffUser();
  if (!user) {
    throw new AuthError("Valid staff authentication is required");
  }
  return user;
}

export interface GuardAuditContext {
  targetEntity?: string;
  targetId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function requireRole(
  allowedRoles: readonly UserRole[],
  auditContext?: GuardAuditContext
): Promise<AuthenticatedStaffUser> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      actionType: AUDIT_ACTIONS.RBAC_ACCESS_DENIED,
      targetEntity: auditContext?.targetEntity ?? "route",
      targetId: auditContext?.targetId ?? null,
      metadata: {
        requiredRoles: allowedRoles,
        actualRole: user.role,
      },
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
    });
    throw new ForbiddenError(
      `Role ${user.role} is not permitted for this operation`
    );
  }
  return user;
}

export async function requirePermission(
  permission: Permission,
  auditContext?: GuardAuditContext
): Promise<AuthenticatedStaffUser> {
  const user = await requireAuth();
  if (!hasPermission(user.role, permission)) {
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      actionType: AUDIT_ACTIONS.RBAC_ACCESS_DENIED,
      targetEntity: auditContext?.targetEntity ?? "permission",
      targetId: auditContext?.targetId ?? permission,
      metadata: {
        requiredPermission: permission,
        actualRole: user.role,
      },
      ipAddress: auditContext?.ipAddress,
      userAgent: auditContext?.userAgent,
    });
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
  return user;
}

export interface ActiveStayContext {
  staySessionId: string;
  bookingId: string;
  bookingRef: string;
  roomId: string;
  roomNumber: string;
  guestFullName: string;
  expiresAt: Date;
}

/**
 * Verifies the guest's in-room HTTP-only session cookie against an active,
 * non-revoked, non-expired `stay_sessions` record for the requested room number.
 */
export async function requireActiveStaySession(
  roomNumberInput: string
): Promise<ActiveStayContext> {
  const roomNumber = sanitizeRoomNumber(roomNumberInput);
  if (!roomNumber) {
    throw new AuthError("Invalid room number");
  }

  const claims = await getRoomSessionFromCookies();
  if (!claims || claims.rm !== roomNumber) {
    throw new AuthError("Active room session is required");
  }

  const session = await prisma.staySession.findUnique({
    where: { id: claims.sid },
    include: {
      room: {
        select: { id: true, roomNumber: true, status: true },
      },
      booking: {
        select: {
          id: true,
          bookingRef: true,
          bookingStatus: true,
          guestFullName: true,
        },
      },
    },
  });

  const now = new Date();
  if (
    !session ||
    !session.isActive ||
    session.revokedAt !== null ||
    session.expiresAt <= now ||
    session.room.roomNumber !== roomNumber ||
    session.booking.bookingStatus !== "CHECKED_IN"
  ) {
    throw new AuthError("Stay session is inactive, expired, or revoked");
  }

  await prisma.staySession.update({
    where: { id: session.id },
    data: { lastAccessedAt: now },
  });

  return {
    staySessionId: session.id,
    bookingId: session.booking.id,
    bookingRef: session.booking.bookingRef,
    roomId: session.room.id,
    roomNumber: session.room.roomNumber,
    guestFullName: session.booking.guestFullName,
    expiresAt: session.expiresAt,
  };
}

/**
 * Standardizes API route error handling so security exceptions map to exact HTTP codes
 * without leaking stack traces or database internals.
 */
export function withApiErrorHandling<TArgs extends unknown[]>(
  handler: (...args: TArgs) => Promise<NextResponse>
): (...args: TArgs) => Promise<NextResponse> {
  return async (...args: TArgs): Promise<NextResponse> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof AppError) {
        const headers: Record<string, string> = {};
        if (error instanceof RateLimitError) {
          headers["Retry-After"] = String(error.retryAfterSeconds);
        }
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: error.code,
              message: error.message,
              details: error.details ?? undefined,
            },
          },
          { status: error.statusCode, headers }
        );
      }

      console.error("[API] Unhandled error:", error);
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected internal error occurred",
          },
        },
        { status: 500 }
      );
    }
  };
}
