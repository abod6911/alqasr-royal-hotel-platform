import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { assertNotInMaintenance } from "@/lib/feature-flags";
import {
  AUDIT_ACTIONS,
  AuthError,
  ConflictError,
  NotFoundError,
  ValidationError,
  createSignedStayToken,
  enforceRateLimit,
  generateStayPin,
  hashPassword,
  roomPinRateLimiter,
  sanitizeRoomNumber,
  sha256Hex,
  verifyPassword,
  verifySignedStayToken,
  writeAuditLog,
  type AuthenticatedStaffUser,
} from "@/lib/security";

export interface IssuedStaySession {
  staySessionId: string;
  roomId: string;
  roomNumber: string;
  bookingId: string;
  plainPin: string;
  signedToken: string;
  expiresAt: Date;
}

/**
 * Creates a fresh active stay session for a checked-in booking & assigned room.
 * Revokes any lingering active session for that room first to preserve the single-active-session invariant.
 */
export async function createStaySession(input: {
  bookingId: string;
  roomId: string;
  roomNumber: string;
  expiresAt: Date;
  actor?: AuthenticatedStaffUser | null;
  tx?: Prisma.TransactionClient;
  ipAddress?: string | null;
}): Promise<IssuedStaySession> {
  const run = async (tx: Prisma.TransactionClient) => {
    const now = new Date();
    await tx.staySession.updateMany({
      where: {
        roomId: input.roomId,
        isActive: true,
        revokedAt: null,
      },
      data: {
        isActive: false,
        revokedAt: now,
      },
    });

    const staySessionId = crypto.randomUUID();
    const plainPin = generateStayPin();
    const accessPinHash = await hashPassword(plainPin);
    const { token: signedToken, tokenHash: signedTokenHash } =
      createSignedStayToken({
        staySessionId,
        roomId: input.roomId,
        roomNumber: input.roomNumber,
        expiresAt: input.expiresAt,
      });

    await tx.staySession.create({
      data: {
        id: staySessionId,
        bookingId: input.bookingId,
        roomId: input.roomId,
        accessPinHash,
        signedTokenHash,
        isActive: true,
        expiresAt: input.expiresAt,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: input.actor?.id ?? null,
      actorRole: input.actor?.role ?? "SYSTEM",
      actionType: AUDIT_ACTIONS.STAY_SESSION_CREATED,
      targetEntity: "stay_sessions",
      targetId: staySessionId,
      metadata: {
        bookingId: input.bookingId,
        roomId: input.roomId,
        roomNumber: input.roomNumber,
        expiresAt: input.expiresAt.toISOString(),
      },
      ipAddress: input.ipAddress,
    });

    return {
      staySessionId,
      roomId: input.roomId,
      roomNumber: input.roomNumber,
      bookingId: input.bookingId,
      plainPin,
      signedToken,
      expiresAt: input.expiresAt,
    };
  };

  if (input.tx) {
    return run(input.tx);
  }
  return prisma.$transaction(run);
}

/**
 * Verifies an in-room 6-digit access PIN with sliding-window rate limiting and audit logging.
 */
export async function verifyRoomPinAccess(input: {
  roomNumber: string;
  pin: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{
  staySessionId: string;
  roomId: string;
  roomNumber: string;
  bookingId: string;
  bookingRef: string;
  guestFullName: string;
  expiresAt: Date;
}> {
  await assertNotInMaintenance();

  const roomNumber = sanitizeRoomNumber(input.roomNumber);
  const pin = input.pin.trim();

  if (!roomNumber) {
    throw new ValidationError("Room number is required");
  }
  if (!/^\d{6}$/.test(pin)) {
    throw new ValidationError("Access PIN must be a 6-digit numeric code");
  }

  const rateLimitKey = `${roomNumber}:${input.ipAddress ?? "unknown"}`;
  await enforceRateLimit(
    roomPinRateLimiter,
    rateLimitKey,
    "Too many failed PIN attempts. Please wait before retrying or contact reception."
  );

  const session = await prisma.staySession.findFirst({
    where: {
      isActive: true,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      room: { roomNumber },
      booking: { bookingStatus: "CHECKED_IN" },
    },
    include: {
      room: { select: { id: true, roomNumber: true } },
      booking: {
        select: { id: true, bookingRef: true, guestFullName: true },
      },
    },
  });

  if (!session) {
    await writeAuditLog({
      actorRole: "GUEST",
      actionType: AUDIT_ACTIONS.STAY_SESSION_PIN_FAILED,
      targetEntity: "rooms",
      targetId: roomNumber,
      metadata: { reason: "NO_ACTIVE_SESSION" },
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
    throw new AuthError("No active stay session found for this room");
  }

  const isValid = await verifyPassword(pin, session.accessPinHash);
  if (!isValid) {
    await writeAuditLog({
      actorRole: "GUEST",
      actionType: AUDIT_ACTIONS.STAY_SESSION_PIN_FAILED,
      targetEntity: "stay_sessions",
      targetId: session.id,
      metadata: { roomNumber, reason: "INVALID_PIN" },
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
    throw new AuthError("Invalid room access PIN");
  }

  await prisma.staySession.update({
    where: { id: session.id },
    data: { lastAccessedAt: new Date() },
  });

  await writeAuditLog({
    actorRole: "GUEST_SESSION",
    actionType: AUDIT_ACTIONS.STAY_SESSION_VERIFIED_PIN,
    targetEntity: "stay_sessions",
    targetId: session.id,
    metadata: {
      roomNumber,
      bookingRef: session.booking.bookingRef,
    },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return {
    staySessionId: session.id,
    roomId: session.room.id,
    roomNumber: session.room.roomNumber,
    bookingId: session.booking.id,
    bookingRef: session.booking.bookingRef,
    guestFullName: session.booking.guestFullName,
    expiresAt: session.expiresAt,
  };
}

/**
 * Verifies an HMAC-SHA256 signed QR stay token and binds it to the active DB session.
 */
export async function verifySignedRoomToken(input: {
  roomNumber: string;
  token: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{
  staySessionId: string;
  roomId: string;
  roomNumber: string;
  bookingId: string;
  expiresAt: Date;
}> {
  await assertNotInMaintenance();

  const roomNumber = sanitizeRoomNumber(input.roomNumber);
  const payload = verifySignedStayToken(input.token);
  if (!payload || payload.rm !== roomNumber) {
    throw new AuthError("Invalid or expired room QR token");
  }

  const tokenHash = sha256Hex(input.token);
  const session = await prisma.staySession.findUnique({
    where: { signedTokenHash: tokenHash },
    include: {
      room: { select: { id: true, roomNumber: true } },
      booking: { select: { id: true, bookingStatus: true } },
    },
  });

  if (
    !session ||
    !session.isActive ||
    session.revokedAt !== null ||
    session.expiresAt <= new Date() ||
    session.room.roomNumber !== roomNumber ||
    session.booking.bookingStatus !== "CHECKED_IN"
  ) {
    throw new AuthError("Stay session is no longer active");
  }

  await prisma.staySession.update({
    where: { id: session.id },
    data: { lastAccessedAt: new Date() },
  });

  await writeAuditLog({
    actorRole: "GUEST_SESSION",
    actionType: AUDIT_ACTIONS.STAY_SESSION_VERIFIED_TOKEN,
    targetEntity: "stay_sessions",
    targetId: session.id,
    metadata: { roomNumber },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return {
    staySessionId: session.id,
    roomId: session.room.id,
    roomNumber: session.room.roomNumber,
    bookingId: session.booking.id,
    expiresAt: session.expiresAt,
  };
}

export async function revokeStaySession(input: {
  staySessionId: string;
  actor: AuthenticatedStaffUser;
  tx?: Prisma.TransactionClient;
  ipAddress?: string | null;
}): Promise<void> {
  const run = async (tx: Prisma.TransactionClient) => {
    const existing = await tx.staySession.findUnique({
      where: { id: input.staySessionId },
    });
    if (!existing) {
      throw new NotFoundError("Stay session not found");
    }
    if (!existing.isActive || existing.revokedAt !== null) {
      throw new ConflictError("Stay session is already revoked");
    }

    await tx.staySession.update({
      where: { id: existing.id },
      data: {
        isActive: false,
        revokedAt: new Date(),
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: input.actor.id,
      actorRole: input.actor.role,
      actionType: AUDIT_ACTIONS.STAY_SESSION_REVOKED,
      targetEntity: "stay_sessions",
      targetId: existing.id,
      metadata: {
        bookingId: existing.bookingId,
        roomId: existing.roomId,
      },
      ipAddress: input.ipAddress,
    });
  };

  if (input.tx) {
    return run(input.tx);
  }
  return prisma.$transaction(run);
}
