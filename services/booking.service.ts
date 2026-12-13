import { Prisma, type Booking, type PaymentMethod } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  assertNotInMaintenance,
  isFeatureEnabled,
  requireFeatureFlag,
} from "@/lib/feature-flags";
import {
  AUDIT_ACTIONS,
  ConflictError,
  NotFoundError,
  ValidationError,
  generateBookingRef,
  hasPermission,
  sanitizeEmail,
  sanitizePhone,
  sanitizePlainText,
  writeAuditLog,
  type AuthenticatedStaffUser,
} from "@/lib/security";
import { computeStayPriceBreakdown } from "./pricing.service";
import { createStaySession, type IssuedStaySession } from "./stay-session.service";

const ACTIVE_BOOKING_STATUSES = ["PENDING", "CONFIRMED", "CHECKED_IN"] as const;

export const createBookingSchema = z.object({
  roomTypeId: z.string().uuid(),
  guestFullName: z.string().trim().min(2).max(120),
  guestPhone: z.string().trim().min(7).max(32),
  guestEmail: z.string().trim().email().max(254),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  adults: z.number().int().min(1).max(12),
  children: z.number().int().min(0).max(12).default(0),
  arrivalTime: z.string().trim().max(40).optional(),
  specialRequests: z.string().trim().max(1000).optional(),
  promoCode: z.string().trim().max(32).optional(),
  payOnline: z.boolean().default(false),
  paymentMethod: z
    .enum(["ONLINE_CARD", "APPLE_PAY", "MADA", "CASH", "POS_TERMINAL", "BANK_TRANSFER"])
    .optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

function parseDateOnlyUtc(isoDate: string): Date {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`Invalid date: ${isoDate}`);
  }
  return date;
}

function enumerateNights(checkIn: Date, checkOut: Date): Date[] {
  const nights: Date[] = [];
  const cursor = new Date(checkIn.getTime());
  while (cursor < checkOut) {
    nights.push(new Date(cursor.getTime()));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return nights;
}

function isPostgresExclusionViolation(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2004" || error.code === "P2034") return true;
    const msg = error.message ?? "";
    if (msg.includes("23P01") || msg.includes("bookings_no_assigned_room_overlap") || msg.includes("capacity exceeded")) {
      return true;
    }
  }
  if (error instanceof Error && error.message.includes("23P01")) {
    return true;
  }
  return false;
}

export async function checkRoomTypeAvailability(input: {
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
}): Promise<{
  available: boolean;
  totalBookableRooms: number;
  maxBookedRooms: number;
  remainingRooms: number;
  nightsCount: number;
}> {
  const checkIn = parseDateOnlyUtc(input.checkInDate);
  const checkOut = parseDateOnlyUtc(input.checkOutDate);
  if (checkOut <= checkIn) {
    throw new ValidationError("checkOutDate must be after checkInDate");
  }

  const nights = enumerateNights(checkIn, checkOut);
  const totalBookableRooms = await prisma.room.count({
    where: {
      roomTypeId: input.roomTypeId,
      status: { notIn: ["MAINTENANCE", "BLOCKED"] },
    },
  });

  if (totalBookableRooms === 0) {
    return {
      available: false,
      totalBookableRooms: 0,
      maxBookedRooms: 0,
      remainingRooms: 0,
      nightsCount: nights.length,
    };
  }

  const overlappingBookings = await prisma.booking.findMany({
    where: {
      roomTypeId: input.roomTypeId,
      bookingStatus: { in: [...ACTIVE_BOOKING_STATUSES] },
      checkInDate: { lt: checkOut },
      checkOutDate: { gt: checkIn },
    },
    select: {
      checkInDate: true,
      checkOutDate: true,
    },
  });

  let maxBookedRooms = 0;
  for (const night of nights) {
    const nightCount = overlappingBookings.filter(
      (b) => b.checkInDate <= night && b.checkOutDate > night
    ).length;
    if (nightCount > maxBookedRooms) {
      maxBookedRooms = nightCount;
    }
  }

  const remainingRooms = Math.max(0, totalBookableRooms - maxBookedRooms);
  return {
    available: remainingRooms > 0,
    totalBookableRooms,
    maxBookedRooms,
    remainingRooms,
    nightsCount: nights.length,
  };
}

/**
 * Atomically creates a booking inside a Serializable transaction with row-level locking
 * on `room_types` + per-night inventory verification, reinforced by DB trigger `23P01`.
 */
export async function createBooking(
  rawInput: CreateBookingInput,
  context?: {
    actor?: AuthenticatedStaffUser | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
): Promise<Booking> {
  await assertNotInMaintenance(context?.actor?.role);

  const parsed = createBookingSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ValidationError("Invalid booking details", parsed.error.flatten());
  }
  const input = parsed.data;

  if (input.payOnline) {
    await requireFeatureFlag("enable_online_payments");
  }

  const trimmedPromo = input.promoCode?.trim().toUpperCase() || undefined;
  if (trimmedPromo) {
    await requireFeatureFlag("enable_promo_codes");
  }
  const promoEnabled = trimmedPromo
    ? true
    : await isFeatureEnabled("enable_promo_codes");

  const checkIn = parseDateOnlyUtc(input.checkInDate);
  const checkOut = parseDateOnlyUtc(input.checkOutDate);
  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  if (checkIn < todayUtc) {
    throw new ValidationError("Check-in date cannot be in the past");
  }
  if (checkOut <= checkIn) {
    throw new ValidationError("Check-out date must be after check-in date");
  }

  const nights = enumerateNights(checkIn, checkOut);
  if (nights.length > 60) {
    throw new ValidationError("Maximum single booking stay is 60 nights");
  }

  const sanitizedName = sanitizePlainText(input.guestFullName, 120);
  const sanitizedPhone = sanitizePhone(input.guestPhone);
  const normalizedPhoneDigits = sanitizedPhone.replace(/[\s\-()]/g, "");
  if (!/^\+?\d{7,15}$/.test(normalizedPhoneDigits)) {
    throw new ValidationError("Please provide a valid international phone number");
  }
  const sanitizedEmail = sanitizeEmail(input.guestEmail);
  const sanitizedArrival = input.arrivalTime
    ? sanitizePlainText(input.arrivalTime, 40)
    : null;
  const sanitizedRequestsBody = input.specialRequests
    ? sanitizePlainText(input.specialRequests, 900)
    : null;
  const sanitizedRequests = [
    sanitizedArrival ? `ETA: ${sanitizedArrival}` : null,
    sanitizedRequestsBody,
  ]
    .filter(Boolean)
    .join(" | ") || null;

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Lock the RoomType row to serialize concurrent availability checks in-app
        await tx.$executeRaw`SELECT id FROM "room_types" WHERE id = ${input.roomTypeId}::uuid FOR UPDATE`;

        const roomType = await tx.roomType.findUnique({
          where: { id: input.roomTypeId },
        });
        if (!roomType || !roomType.isActive) {
          throw new NotFoundError("Selected room type is not available");
        }
        if (
          input.adults > roomType.maxAdults ||
          input.children > roomType.maxChildren
        ) {
          throw new ValidationError(
            `Guest count exceeds room capacity (max ${roomType.maxAdults} adults, ${roomType.maxChildren} children)`
          );
        }

        const totalBookableRooms = await tx.room.count({
          where: {
            roomTypeId: roomType.id,
            status: { notIn: ["MAINTENANCE", "BLOCKED"] },
          },
        });
        if (totalBookableRooms <= 0) {
          throw new ConflictError("No bookable rooms exist for this room type");
        }

        const overlapping = await tx.booking.findMany({
          where: {
            roomTypeId: roomType.id,
            bookingStatus: { in: [...ACTIVE_BOOKING_STATUSES] },
            checkInDate: { lt: checkOut },
            checkOutDate: { gt: checkIn },
          },
          select: { checkInDate: true, checkOutDate: true },
        });

        for (const night of nights) {
          const bookedForNight = overlapping.filter(
            (b) => b.checkInDate <= night && b.checkOutDate > night
          ).length;
          if (bookedForNight + 1 > totalBookableRooms) {
            await writeAuditLog({
              actorUserId: context?.actor?.id ?? null,
              actorRole: context?.actor?.role ?? "PUBLIC_GUEST",
              actionType: AUDIT_ACTIONS.BOOKING_CONFLICT_BLOCKED,
              targetEntity: "room_types",
              targetId: roomType.id,
              metadata: {
                checkInDate: input.checkInDate,
                checkOutDate: input.checkOutDate,
                conflictNight: night.toISOString().slice(0, 10),
              },
              ipAddress: context?.ipAddress,
              userAgent: context?.userAgent,
            });
            throw new ConflictError(
              "No rooms remaining for the selected dates. Please choose different dates or room type."
            );
          }
        }

        const pricing = computeStayPriceBreakdown({
          nightlyRate: Number(roomType.basePrice),
          nights: nights.length,
          promoCode: trimmedPromo,
          promoEnabled,
        });
        const totalAmount = new Prisma.Decimal(pricing.totalAmount.toFixed(2));
        const bookingRef = generateBookingRef();

        const booking = await tx.booking.create({
          data: {
            bookingRef,
            roomTypeId: roomType.id,
            guestFullName: sanitizedName,
            guestPhone: sanitizedPhone,
            guestEmail: sanitizedEmail,
            checkInDate: checkIn,
            checkOutDate: checkOut,
            adults: input.adults,
            children: input.children,
            specialRequests: sanitizedRequests,
            totalAmount,
            bookingStatus: "PENDING",
            paymentStatus: "UNPAID",
            paymentMethod: input.payOnline
              ? undefined
              : ((input.paymentMethod as PaymentMethod | undefined) ?? undefined),
            processedByUserId: context?.actor?.id ?? null,
          },
        });

        await writeAuditLog({
          tx,
          actorUserId: context?.actor?.id ?? null,
          actorRole: context?.actor?.role ?? "PUBLIC_GUEST",
          actionType: AUDIT_ACTIONS.BOOKING_CREATED,
          targetEntity: "bookings",
          targetId: booking.id,
          metadata: {
            bookingRef: booking.bookingRef,
            roomTypeId: roomType.id,
            nights: nights.length,
            promoCode: pricing.promoCode,
            discountAmount: pricing.discountAmount,
            municipalityFee: pricing.municipalityFee,
            vatAmount: pricing.vatAmount,
            totalAmount: booking.totalAmount.toString(),
          },
          ipAddress: context?.ipAddress,
          userAgent: context?.userAgent,
        });

        return booking;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (error) {
    if (isPostgresExclusionViolation(error)) {
      throw new ConflictError(
        "Booking overlap detected: room availability changed concurrently."
      );
    }
    throw error;
  }
}

/**
 * Checks a guest in, assigns an available physical room, marks it OCCUPIED,
 * and issues an active in-room StaySession (PIN + signed QR token).
 */
export async function checkInBooking(input: {
  bookingId: string;
  roomId: string;
  actor: AuthenticatedStaffUser;
  ipAddress?: string | null;
}): Promise<{ booking: Booking; staySession: IssuedStaySession }> {
  if (!hasPermission(input.actor.role, "bookings:check_in_out")) {
    throw new ValidationError("Actor lacks check-in permission");
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { id: input.bookingId },
        });
        if (!booking) {
          throw new NotFoundError("Booking not found");
        }
        if (
          booking.bookingStatus !== "PENDING" &&
          booking.bookingStatus !== "CONFIRMED"
        ) {
          throw new ConflictError(
            `Cannot check in booking with status ${booking.bookingStatus}`
          );
        }

        const room = await tx.room.findUnique({
          where: { id: input.roomId },
        });
        if (!room) {
          throw new NotFoundError("Physical room not found");
        }
        if (room.roomTypeId !== booking.roomTypeId) {
          throw new ValidationError(
            "Assigned room does not match the booked room type"
          );
        }
        if (room.status !== "AVAILABLE") {
          throw new ConflictError(
            `Room ${room.roomNumber} is currently ${room.status}`
          );
        }

        const updatedBooking = await tx.booking.update({
          where: { id: booking.id },
          data: {
            assignedRoomId: room.id,
            bookingStatus: "CHECKED_IN",
            processedByUserId: input.actor.id,
          },
        });

        await tx.room.update({
          where: { id: room.id },
          data: { status: "OCCUPIED" },
        });

        // Stay session expires at check-out date 15:00 UTC (generous grace window)
        const expiresAt = new Date(booking.checkOutDate.getTime());
        expiresAt.setUTCHours(15, 0, 0, 0);
        if (expiresAt <= new Date()) {
          expiresAt.setTime(Date.now() + 24 * 60 * 60 * 1000);
        }

        const staySession = await createStaySession({
          bookingId: booking.id,
          roomId: room.id,
          roomNumber: room.roomNumber,
          expiresAt,
          actor: input.actor,
          tx,
          ipAddress: input.ipAddress,
        });

        await writeAuditLog({
          tx,
          actorUserId: input.actor.id,
          actorRole: input.actor.role,
          actionType: AUDIT_ACTIONS.BOOKING_CHECKED_IN,
          targetEntity: "bookings",
          targetId: booking.id,
          metadata: {
            bookingRef: booking.bookingRef,
            roomNumber: room.roomNumber,
          },
          ipAddress: input.ipAddress,
        });

        return { booking: updatedBooking, staySession };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (error) {
    if (isPostgresExclusionViolation(error)) {
      throw new ConflictError(
        "Physical room is already assigned for overlapping dates."
      );
    }
    throw error;
  }
}

/**
 * Checks a guest out, frees the assigned room (AVAILABLE), and revokes all active stay sessions.
 */
export async function checkOutBooking(input: {
  bookingId: string;
  actor: AuthenticatedStaffUser;
  ipAddress?: string | null;
}): Promise<Booking> {
  if (!hasPermission(input.actor.role, "bookings:check_in_out")) {
    throw new ValidationError("Actor lacks check-out permission");
  }

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
    });
    if (!booking) {
      throw new NotFoundError("Booking not found");
    }
    if (booking.bookingStatus !== "CHECKED_IN") {
      throw new ConflictError(
        `Cannot check out booking with status ${booking.bookingStatus}`
      );
    }

    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: {
        bookingStatus: "CHECKED_OUT",
        processedByUserId: input.actor.id,
      },
    });

    const activeSessions = await tx.staySession.findMany({
      where: { bookingId: booking.id, isActive: true, revokedAt: null },
      select: { id: true },
    });

    if (booking.assignedRoomId) {
      await tx.room.update({
        where: { id: booking.assignedRoomId },
        data: {
          status: "AVAILABLE",
          notes: "NEEDS_CLEANING",
        },
      });

      const turnoverSessionId = activeSessions[0]?.id;
      if (turnoverSessionId) {
        await tx.housekeepingRequest.create({
          data: {
            staySessionId: turnoverSessionId,
            roomId: booking.assignedRoomId,
            requestType: "CLEANING",
            notes: "Post-checkout turnover cleaning",
            status: "PENDING",
            handledByUserId: input.actor.id,
          },
        });
      }
    }

    const now = new Date();
    await tx.staySession.updateMany({
      where: { bookingId: booking.id, isActive: true, revokedAt: null },
      data: { isActive: false, revokedAt: now },
    });

    for (const s of activeSessions) {
      await writeAuditLog({
        tx,
        actorUserId: input.actor.id,
        actorRole: input.actor.role,
        actionType: AUDIT_ACTIONS.STAY_SESSION_REVOKED,
        targetEntity: "stay_sessions",
        targetId: s.id,
        metadata: { bookingId: booking.id, reason: "CHECKOUT" },
        ipAddress: input.ipAddress,
      });
    }

    await writeAuditLog({
      tx,
      actorUserId: input.actor.id,
      actorRole: input.actor.role,
      actionType: AUDIT_ACTIONS.BOOKING_CHECKED_OUT,
      targetEntity: "bookings",
      targetId: booking.id,
      metadata: {
        bookingRef: booking.bookingRef,
        assignedRoomId: booking.assignedRoomId,
      },
      ipAddress: input.ipAddress,
    });

    return updatedBooking;
  });
}
