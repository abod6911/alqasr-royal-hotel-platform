import type { Booking, PaymentMethod } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  assertNotInMaintenance,
  requireFeatureFlag,
} from "@/lib/feature-flags";
import {
  AUDIT_ACTIONS,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  hasPermission,
  sanitizePlainText,
  writeAuditLog,
  type AuthenticatedStaffUser,
} from "@/lib/security";
import { getPaymentGatewayAdapter, type CheckoutIntentResult } from "./payments";

const onlinePaymentMethodSchema = z.enum(["ONLINE_CARD", "APPLE_PAY", "MADA"]);
const receptionPaymentMethodSchema = z.enum([
  "CASH",
  "POS_CARD",
  "POS_TERMINAL",
  "MADA",
  "BANK_TRANSFER",
]);

/**
 * Initiates a pending online payment intent for an unpaid booking.
 * Strictly gated by `enable_online_payments`. Never marks a booking as `PAID_ONLINE`;
 * only the cryptographically verified webhook endpoint may finalize `PAID_ONLINE`.
 */
export async function initiateOnlinePayment(input: {
  bookingId: string;
  paymentMethod: z.infer<typeof onlinePaymentMethodSchema>;
  ipAddress?: string | null;
}): Promise<{ booking: Booking; intent: CheckoutIntentResult }> {
  await assertNotInMaintenance();
  await requireFeatureFlag("enable_online_payments");

  const method = onlinePaymentMethodSchema.parse(input.paymentMethod);

  return prisma.$transaction(async (tx) => {
    const [booking, settings] = await Promise.all([
      tx.booking.findUnique({ where: { id: input.bookingId } }),
      tx.hotelSettings.findUnique({
        where: { id: "default" },
        select: { currency: true },
      }),
    ]);
    if (!booking) {
      throw new NotFoundError("Booking not found");
    }
    if (booking.bookingStatus === "CANCELLED") {
      throw new ConflictError("Cannot pay for a cancelled booking");
    }
    if (booking.paymentStatus !== "UNPAID") {
      throw new ConflictError(
        `Booking payment is already ${booking.paymentStatus}`
      );
    }

    const adapter = getPaymentGatewayAdapter();
    const intent = await adapter.createCheckoutIntent({
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      amount: Number(booking.totalAmount),
      currency: settings?.currency ?? "SAR",
      paymentMethod: method,
      guestEmail: booking.guestEmail,
      guestFullName: booking.guestFullName,
    });

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: {
        paymentMethod: method as PaymentMethod,
        paymentReference: intent.intentId,
      },
    });

    await writeAuditLog({
      tx,
      actorRole: "PUBLIC_GUEST",
      actionType: AUDIT_ACTIONS.PAYMENT_INTENT_CREATED,
      targetEntity: "bookings",
      targetId: booking.id,
      metadata: {
        bookingRef: booking.bookingRef,
        provider: intent.provider,
        intentId: intent.intentId,
        paymentMethod: method,
        amount: booking.totalAmount.toString(),
      },
      ipAddress: input.ipAddress,
    });

    return { booking: updated, intent };
  });
}

/**
 * Records an in-person reception payment (cash, POS, Mada, bank transfer).
 */
export async function recordReceptionPayment(input: {
  bookingId: string;
  paymentMethod: z.infer<typeof receptionPaymentMethodSchema>;
  paymentReference?: string;
  actor: AuthenticatedStaffUser;
  ipAddress?: string | null;
}): Promise<Booking> {
  if (!hasPermission(input.actor.role, "payments:record_reception")) {
    throw new ForbiddenError("Actor lacks permission to record reception payments");
  }

  const parsedMethod = receptionPaymentMethodSchema.parse(input.paymentMethod);
  const method: PaymentMethod =
    parsedMethod === "POS_CARD" ? "POS_TERMINAL" : parsedMethod;
  const reference = input.paymentReference
    ? sanitizePlainText(input.paymentReference, 128)
    : null;

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
    });
    if (!booking) {
      throw new NotFoundError("Booking not found");
    }
    if (booking.bookingStatus === "CANCELLED") {
      throw new ConflictError("Cannot record payment for a cancelled booking");
    }
    if (booking.paymentStatus !== "UNPAID") {
      throw new ConflictError(
        `Booking payment is already ${booking.paymentStatus}`
      );
    }

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: {
        paymentStatus: "PAID_AT_RECEPTION",
        paymentMethod: method as PaymentMethod,
        paymentReference: reference,
        paidAt: new Date(),
        processedByUserId: input.actor.id,
        bookingStatus:
          booking.bookingStatus === "PENDING"
            ? "CONFIRMED"
            : booking.bookingStatus,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: input.actor.id,
      actorRole: input.actor.role,
      actionType: AUDIT_ACTIONS.PAYMENT_RECORDED_RECEPTION,
      targetEntity: "bookings",
      targetId: booking.id,
      metadata: {
        bookingRef: booking.bookingRef,
        paymentMethod: method,
        amount: booking.totalAmount.toString(),
      },
      ipAddress: input.ipAddress,
    });

    return updated;
  });
}

/**
 * Refunds a paid booking. Restricted to HOTEL_OWNER and PLATFORM_OWNER.
 */
export async function refundPayment(input: {
  bookingId: string;
  reason: string;
  actor: AuthenticatedStaffUser;
  ipAddress?: string | null;
}): Promise<Booking> {
  if (!hasPermission(input.actor.role, "payments:refund")) {
    throw new ForbiddenError("Only HOTEL_OWNER or PLATFORM_OWNER may issue refunds");
  }

  const reason = sanitizePlainText(input.reason, 300);
  if (!reason) {
    throw new ValidationError("Refund reason is required");
  }

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
    });
    if (!booking) {
      throw new NotFoundError("Booking not found");
    }
    if (
      booking.paymentStatus !== "PAID_ONLINE" &&
      booking.paymentStatus !== "PAID_AT_RECEPTION"
    ) {
      throw new ConflictError(
        `Cannot refund booking with payment status ${booking.paymentStatus}`
      );
    }

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: {
        paymentStatus: "REFUNDED",
        processedByUserId: input.actor.id,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: input.actor.id,
      actorRole: input.actor.role,
      actionType: AUDIT_ACTIONS.PAYMENT_REFUNDED,
      targetEntity: "bookings",
      targetId: booking.id,
      metadata: {
        bookingRef: booking.bookingRef,
        previousStatus: booking.paymentStatus,
        amount: booking.totalAmount.toString(),
        reason,
      },
      ipAddress: input.ipAddress,
    });

    return updated;
  });
}
